'use client';

import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileText,
  Loader2,
  ShieldCheck,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import Link from 'next/link';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { useMemo, useRef, useState, type FormEvent } from 'react';
import {
  createCustomerOrder,
  generateTrackingToken,
  uploadCustomerFiles,
  validateCustomerFile,
} from '@/lib/supabase/operations';
import { formatBytes } from '@/lib/utils/imageCompression';
import type { ServiceRow, SiteSettingsRow } from '@/types/database';

interface SelfApplyFlowProps {
  settings: SiteSettingsRow;
  services: ServiceRow[];
}

export function SelfApplyFlow({ settings, services }: SelfApplyFlowProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedServiceId, setSelectedServiceId] = useState(
    services[0]?.id ?? ''
  );

  // Form details stored in form_data for 1-click Copy in FormViewerPanel
  const [fullName, setFullName] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [motherName, setMotherName] = useState('');
  const [dob, setDob] = useState('');
  const [category, setCategory] = useState('General / Open');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [extraNotes, setExtraNotes] = useState('');

  const [docFiles, setDocFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<{
    token: string;
    serviceName: string;
    applicantName: string;
    submittedAt: string;
  } | null>(null);

  const selectedService = useMemo(
    () =>
      services.find((s) => s.id === selectedServiceId) ?? services[0] ?? null,
    [services, selectedServiceId]
  );

  const handleDownloadReceipt = async () => {
    if (!submitted) return;
    const pdfDoc = await PDFDocument.create();
    const page = pdfDoc.addPage([595, 420]);
    const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const regular = await pdfDoc.embedFont(StandardFonts.Helvetica);

    page.drawRectangle({
      x: 24,
      y: 24,
      width: 547,
      height: 372,
      borderColor: rgb(0.05, 0.45, 0.8),
      borderWidth: 2,
    });

    page.drawText(settings.branding.shop_name, {
      x: 44,
      y: 356,
      size: 16,
      font: bold,
      color: rgb(0.05, 0.25, 0.5),
    });
    page.drawText('SELF-SERVICE FORM INTAKE RECEIPT', {
      x: 44,
      y: 334,
      size: 10,
      font: regular,
      color: rgb(0.35, 0.4, 0.5),
    });

    page.drawText(`Tracking Token ID: ${submitted.token}`, {
      x: 44,
      y: 292,
      size: 18,
      font: bold,
      color: rgb(0.02, 0.52, 0.78),
    });

    const lines = [
      `Applicant Name: ${submitted.applicantName}`,
      `Service Requested: ${submitted.serviceName}`,
      `Mobile: ${mobile}`,
      `Submitted On: ${submitted.submittedAt}`,
      `Shop Phone: ${settings.branding.phone || settings.branding.whatsapp_number}`,
      'Note: Track live status anytime at /track with your Token ID + Mobile.',
    ];

    lines.forEach((line, idx) => {
      page.drawText(line, {
        x: 44,
        y: 246 - idx * 28,
        size: 11,
        font: regular,
        color: rgb(0.15, 0.18, 0.25),
      });
    });

    const bytes = await pdfDoc.save();
    const blob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `receipt-${submitted.token}.pdf`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!fullName.trim()) {
      setError('Applicant full name is required.');
      return;
    }
    if (mobile.replace(/\D/g, '').length < 10) {
      setError('Enter a valid 10-digit mobile number.');
      return;
    }

    setSubmitting(true);
    try {
      const token = generateTrackingToken('NC');
      const uploadRes = await uploadCustomerFiles(docFiles, `apply/${token}`);

      const formData: Record<string, string> = {
        Full_Name: fullName.trim(),
        Father_Name: fatherName.trim() || '-',
        Mother_Name: motherName.trim() || '-',
        Date_Of_Birth: dob || '-',
        Category: category,
        Mobile: mobile.trim(),
        Email: email.trim() || '-',
        Address: address.trim() || '-',
      };
      if (extraNotes.trim()) {
        formData.Additional_Notes = extraNotes.trim();
      }

      const serviceName = selectedService?.name || 'Digital Seva Application';
      const parsedPrice = Number(
        selectedService?.price_text.match(/(\d+)/)?.[1] ?? 100
      );

      await createCustomerOrder({
        tracking_code: token,
        order_type: 'apply',
        customer_name: fullName.trim(),
        customer_phone: mobile.trim(),
        service_name: serviceName,
        amount: parsedPrice,
        form_data: formData,
        file_urls: uploadRes.paths,
      });

      void fetch('/api/notify/new-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token_id: token,
          order_type: 'apply',
          customerName: fullName.trim(),
          customerPhone: mobile.trim(),
          serviceName,
          amount: parsedPrice,
        }),
      }).catch(() => undefined);

      setSubmitted({
        token,
        serviceName,
        applicantName: fullName.trim(),
        submittedAt: new Date().toLocaleString(),
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to submit intake form.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="mx-auto max-w-xl rounded-3xl border border-emerald-500/30 bg-white/90 p-7 text-center shadow-xl dark:bg-slate-900/85">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4" />
          Application Details Saved for Operator
        </span>

        <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-950/70">
          <div className="text-xs font-semibold uppercase text-slate-400">
            Tracking Token ID
          </div>
          <div className="mt-1 text-4xl font-black text-sky-600 dark:text-sky-400">
            {submitted.token}
          </div>
          <div className="mt-2 text-xs text-slate-600 dark:text-slate-300">
            {submitted.serviceName} • {submitted.applicantName}
          </div>
        </div>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={handleDownloadReceipt}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-indigo-500"
          >
            <Download className="h-4 w-4" />
            Download PDF Receipt
          </button>

          <Link
            href={`/track?token=${encodeURIComponent(submitted.token)}`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-sky-500"
          >
            Track Application
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs font-semibold text-sky-700 dark:text-sky-300">
          <ClipboardCheck className="h-3.5 w-3.5" />
          Zero-Typo Self-Service Form Intake
        </div>
        <h1 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl dark:text-white">
          Submit Details &amp; Documents Before Visiting
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Step {step} of 3 — Your operator receives structured details for instant, typo-free portal submission.
        </p>
      </div>

      {/* Stepper Indicator */}
      <div className="grid grid-cols-3 gap-2">
        {[
          [1, '1. Choose Service'],
          [2, '2. Applicant Info'],
          [3, '3. Upload & Submit'],
        ].map(([num, label]) => (
          <div
            key={num}
            className={`rounded-xl border px-3 py-2 text-center text-xs font-bold ${
              step === num
                ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                : step > Number(num)
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 bg-white/70 text-slate-500 dark:border-slate-800 dark:bg-slate-900/60'
            }`}
          >
            {label}
          </div>
        ))}
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-3xl border border-slate-200 bg-white/90 p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/80"
      >
        {step === 1 ? (
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Select Service / Application Type
              </label>
              <select
                value={selectedService?.id ?? ''}
                onChange={(e) => setSelectedServiceId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold dark:border-slate-800 dark:bg-slate-950"
              >
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.price_text})
                  </option>
                ))}
              </select>
            </div>

            {selectedService ? (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/70">
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  Required Documents Checklist ({selectedService.turnaround_time})
                </div>
                <ul className="mt-2.5 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                  {selectedService.required_documents.map((doc, idx) => (
                    <li key={idx} className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                      <span>{doc}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-sky-500"
              >
                Continue to Applicant Details
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Full Name (as per Aadhaar/10th) *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Father&apos;s Name
                </label>
                <input
                  type="text"
                  value={fatherName}
                  onChange={(e) => setFatherName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Mother&apos;s Name
                </label>
                <input
                  type="text"
                  value={motherName}
                  onChange={(e) => setMotherName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Date of Birth
                </label>
                <input
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-950"
                >
                  <option value="General / Open">General / Open</option>
                  <option value="OBC (Non-Creamy Layer)">OBC (Non-Creamy Layer)</option>
                  <option value="SC">SC</option>
                  <option value="ST">ST</option>
                  <option value="EWS">EWS</option>
                  <option value="SBC / VJNT">SBC / VJNT</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold">
                  Email ID
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-950"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold">
                  Full Postal Address (with PIN Code)
                </label>
                <textarea
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-950"
                />
              </div>
            </div>

            <div className="flex justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-semibold dark:border-slate-700"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!fullName.trim() || mobile.replace(/\D/g, '').length < 10) {
                    setError('Please enter your Full Name and valid 10-digit Mobile.');
                    return;
                  }
                  setError(null);
                  setStep(3);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-sky-500"
              >
                Next: Upload Documents
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="space-y-4">
            <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-6 text-center dark:border-slate-700 dark:bg-slate-950/60">
              <UploadCloud className="mx-auto h-8 w-8 text-sky-500" />
              <p className="mt-2 text-sm font-bold">
                Upload Document Scans / Photos (Optional)
              </p>
              <p className="mt-1 text-xs text-slate-500">
                PDF, JPG, PNG, or WebP • Max 15 MB per file (or bring originals to the counter).
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-3 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white"
              >
                Select Documents (Max 15 MB each)
              </button>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  setError(null);
                  if (e.target.files?.length) {
                    const valid: File[] = [];
                    for (const file of Array.from(e.target.files)) {
                      const validationError = validateCustomerFile(file);
                      if (validationError) {
                        setError(validationError);
                        continue;
                      }
                      valid.push(file);
                    }
                    if (valid.length > 0) {
                      setDocFiles((prev) => [...prev, ...valid]);
                    }
                  }
                  e.target.value = '';
                }}
              />
            </div>

            {docFiles.length > 0 ? (
              <ul className="space-y-2">
                {docFiles.map((file, idx) => (
                  <li
                    key={`${file.name}-${idx}`}
                    className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-800"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <FileText className="h-4 w-4 text-sky-500" />
                      {file.name} ({formatBytes(file.size)})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setDocFiles((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}

            <div>
              <label className="mb-1 block text-xs font-semibold">
                Additional Exam / Form Preference Notes
              </label>
              <textarea
                rows={2}
                value={extraNotes}
                onChange={(e) => setExtraNotes(e.target.value)}
                placeholder="e.g. Preferred exam cities: Pune, Nashik"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-950"
              />
            </div>

            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <ShieldCheck className="h-4 w-4 text-emerald-500" />
              Uploaded documents are stored privately and auto-deleted within 2 hours.
            </div>

            {error ? (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-300">
                {error}
              </div>
            ) : null}

            <div className="flex justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-semibold dark:border-slate-700"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                {submitting ? 'Submitting Form...' : 'Submit Application Intake'}
              </button>
            </div>
          </div>
        ) : null}
      </form>
    </div>
  );
}

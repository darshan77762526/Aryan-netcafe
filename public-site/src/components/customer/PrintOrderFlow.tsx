'use client';

import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Loader2,
  Lock,
  Printer,
  ShieldCheck,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import Link from 'next/link';
import { PDFDocument } from 'pdf-lib';
import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useMemo, useRef, useState, type DragEvent, type FormEvent } from 'react';
import {
  createCustomerOrder,
  extractPrintPricing,
  generateTrackingToken,
  uploadCustomerFiles,
  validateCustomerFile,
} from '@/lib/supabase/operations';
import { consumePendingPrintFiles } from '@/lib/utils/fileTransfer';
import { formatBytes } from '@/lib/utils/imageCompression';
import type { ServiceRow, SiteSettingsRow } from '@/types/database';

interface PrintOrderFlowProps {
  settings: SiteSettingsRow;
  services: ServiceRow[];
}

interface QueuedPrintFile {
  id: string;
  file: File;
  pages: number;
}

async function countFilePages(file: File): Promise<number> {
  if (file.type !== 'application/pdf') return 1;
  try {
    const buffer = await file.arrayBuffer();
    const doc = await PDFDocument.load(buffer, { ignoreEncryption: true });
    return Math.max(1, doc.getPageCount());
  } catch {
    return 1;
  }
}

export function PrintOrderFlow({ settings, services }: PrintOrderFlowProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pricing = useMemo(() => extractPrintPricing(services), [services]);

  const [files, setFiles] = useState<QueuedPrintFile[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [colorMode, setColorMode] = useState<'bw' | 'color'>('bw');
  const [sides, setSides] = useState<'single' | 'double'>('single');
  const [copies, setCopies] = useState(1);
  const [spiralBinding, setSpiralBinding] = useState(false);
  const [lamination, setLamination] = useState(false);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [forwardedNote, setForwardedNote] = useState<string | null>(null);
  const [copiedUpi, setCopiedUpi] = useState(false);

  const [submittedOrder, setSubmittedOrder] = useState<{
    token: string;
    amount: number;
    totalPages: number;
  } | null>(null);

  // Consume files forwarded from /tools ("Send directly to Print Queue")
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const forwarded = await consumePendingPrintFiles();
      if (cancelled || forwarded.length === 0) return;
      const validForwarded: File[] = [];
      for (const file of forwarded) {
        const errMsg = validateCustomerFile(file);
        if (errMsg) {
          setError(errMsg);
          continue;
        }
        validForwarded.push(file);
      }
      if (validForwarded.length === 0) return;
      const counted = await Promise.all(
        validForwarded.map(async (f) => ({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          file: f,
          pages: await countFilePages(f),
        }))
      );
      if (cancelled) return;
      setFiles((prev) => [...prev, ...counted]);
      setForwardedNote(
        `Loaded ${counted.length} processed file${counted.length === 1 ? '' : 's'} from Smart Tools.`
      );
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const addRawFiles = async (rawList: FileList | File[]) => {
    setError(null);
    const incoming = Array.from(rawList);
    const valid: File[] = [];

    for (const f of incoming) {
      const validationError = validateCustomerFile(f);
      if (validationError) {
        setError(validationError);
        continue;
      }
      valid.push(f);
    }

    if (valid.length === 0) return;

    const counted = await Promise.all(
      valid.map(async (f) => ({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file: f,
        pages: await countFilePages(f),
      }))
    );
    setFiles((prev) => [...prev, ...counted]);
  };

  const totalPagesPerCopy = useMemo(
    () => files.reduce((sum, item) => sum + item.pages, 0),
    [files]
  );

  const totalPrintedPages = totalPagesPerCopy * Math.max(1, copies);

  const calculatedAmount = useMemo(() => {
    if (totalPrintedPages === 0) return 0;
    const perPageRate =
      colorMode === 'color' ? pricing.colorPerPage : pricing.bwPerPage;
    const sideFactor =
      sides === 'double' ? pricing.doubleSidedMultiplier : 1;
    const printCost = Math.ceil(totalPrintedPages * perPageRate * sideFactor);
    const bindingCost = spiralBinding
      ? pricing.spiralBindingFee * Math.max(1, copies)
      : 0;
    const laminationCost = lamination
      ? pricing.laminationFee * Math.max(1, copies)
      : 0;
    return printCost + bindingCost + laminationCost;
  }, [totalPrintedPages, colorMode, sides, copies, spiralBinding, lamination, pricing]);

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files?.length) {
      void addRawFiles(e.dataTransfer.files);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (files.length === 0) {
      setError('Please upload at least one PDF or image file to print.');
      return;
    }
    if (!customerName.trim()) {
      setError('Please enter your name.');
      return;
    }
    const phoneDigits = customerPhone.replace(/\D/g, '');
    if (phoneDigits.length < 10) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }

    setSubmitting(true);
    try {
      const token = generateTrackingToken('NC');
      const uploadRes = await uploadCustomerFiles(
        files.map((f) => f.file),
        `print/${token}`
      );

      await createCustomerOrder({
        tracking_code: token,
        order_type: 'print',
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim(),
        service_name: `${colorMode === 'color' ? 'Color' : 'B&W'} Print (${totalPagesPerCopy} pg × ${copies})`,
        amount: calculatedAmount,
        print_specs: {
          color_mode: colorMode,
          sides,
          copies,
          pages: totalPagesPerCopy,
          binding: spiralBinding ? 'Spiral Binding' : undefined,
          lamination,
          notes: notes.trim() || undefined,
        },
        file_urls: uploadRes.paths,
      });

      // Notify admin portal of the new print order (never blocks checkout)
      void fetch('/api/notify/new-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token_id: token,
          order_type: 'print',
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          serviceName: `${colorMode === 'color' ? 'Color' : 'B&W'} Print • ${totalPagesPerCopy} pages × ${copies}`,
          amount: calculatedAmount,
        }),
      }).catch(() => undefined);

      setSubmittedOrder({
        token,
        amount: calculatedAmount,
        totalPages: totalPrintedPages,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit print job.');
    } finally {
      setSubmitting(false);
    }
  };

  const upiUri = submittedOrder && settings.branding.upi_id
    ? `upi://pay?pa=${encodeURIComponent(settings.branding.upi_id)}&pn=${encodeURIComponent(settings.branding.shop_name)}&am=${submittedOrder.amount.toFixed(2)}&tn=${encodeURIComponent(submittedOrder.token)}&cu=INR`
    : '';

  if (submittedOrder) {
    return (
      <div className="mx-auto max-w-2xl rounded-3xl border border-emerald-500/30 bg-white/90 p-6 shadow-xl backdrop-blur-md sm:p-8 dark:bg-slate-900/85">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4" />
            Print Order Sent to Counter
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs font-semibold text-sky-700 dark:text-sky-300">
            <Lock className="h-3.5 w-3.5" />
            Privacy Vault: Auto-Deletes in 2 Hours
          </span>
        </div>

        <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center dark:border-slate-800 dark:bg-slate-950/70">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Your Tracking Token ID
          </div>
          <div className="mt-1 text-4xl font-extrabold tracking-wide text-sky-600 dark:text-sky-400">
            {submittedOrder.token}
          </div>
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
            {submittedOrder.totalPages} total printed pages • Total Payable:{' '}
            <strong className="text-slate-900 dark:text-white">
              ₹{submittedOrder.amount}
            </strong>
          </p>
        </div>

        {upiUri ? (
          <div className="mt-6 flex flex-col items-center rounded-2xl border border-indigo-200 bg-indigo-50/60 p-6 text-center dark:border-indigo-500/30 dark:bg-indigo-500/10">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Scan to Pay Exact Amount via UPI (₹{submittedOrder.amount})
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              Auto-prefilled with token reference <code>{submittedOrder.token}</code>
            </p>

            <div className="mt-4 rounded-2xl bg-white p-4 shadow-sm">
              <QRCodeSVG value={upiUri} size={180} level="M" />
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <a
                href={upiUri}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                Open UPI App (₹{submittedOrder.amount})
              </a>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(settings.branding.upi_id);
                  setCopiedUpi(true);
                  setTimeout(() => setCopiedUpi(false), 1800);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                {copiedUpi ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copiedUpi ? 'Copied UPI' : settings.branding.upi_id}
              </button>
            </div>
          </div>
        ) : null}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setSubmittedOrder(null);
              setFiles([]);
              setNotes('');
            }}
            className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Send Another Print
          </button>

          <Link
            href={`/track?token=${encodeURIComponent(submittedOrder.token)}`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-sky-500"
          >
            Track Print Progress
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs font-semibold text-sky-700 dark:text-sky-300">
            <Printer className="h-3.5 w-3.5" />
            Automated Online Print Queue
          </div>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            Upload &amp; Configure Printout
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Automatic PDF page detection, live rate calculation, and instant UPI billing.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          Privacy Vault: Uploaded files auto-delete in 2 hours
        </div>
      </div>

      {forwardedNote ? (
        <div className="rounded-2xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-3 text-xs font-semibold text-indigo-700 dark:text-indigo-200">
          {forwardedNote}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-12">
        {/* Left: Upload + Configurator */}
        <div className="space-y-6 lg:col-span-7">
          {/* File Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            className={`rounded-2xl border-2 border-dashed p-6 text-center transition ${
              dragOver
                ? 'border-sky-500 bg-sky-500/10'
                : 'border-slate-300 bg-white/80 dark:border-slate-700 dark:bg-slate-900/70'
            }`}
          >
            <UploadCloud className="mx-auto h-9 w-9 text-sky-500" />
            <p className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
              Drag &amp; drop PDF, JPG, or PNG files
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Pages are counted automatically inside your browser before upload.
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-4 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500"
            >
              Select Files (Max 15 MB each)
            </button>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) void addRawFiles(e.target.files);
                e.target.value = '';
              }}
            />
          </div>

          {error ? (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-300">
              {error}
            </div>
          ) : null}

          {/* Queued File List */}
          {files.length > 0 ? (
            <div className="space-y-2 rounded-2xl border border-slate-200 bg-white/85 p-4 dark:border-slate-800 dark:bg-slate-900/75">
              <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
                <span>Selected Files ({files.length})</span>
                <span>{totalPagesPerCopy} total page(s)</span>
              </div>
              {files.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-950/60"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <FileText className="h-4 w-4 shrink-0 text-sky-500" />
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-slate-900 dark:text-white">
                        {item.file.name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {formatBytes(item.file.size)} • {item.pages} page
                        {item.pages === 1 ? '' : 's'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setFiles((prev) => prev.filter((f) => f.id !== item.id))
                    }
                    className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          {/* Print Configurator */}
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white/85 p-5 dark:border-slate-800 dark:bg-slate-900/75">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Print Settings
            </h2>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Color Mode
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setColorMode('bw')}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      colorMode === 'bw'
                        ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    B&amp;W (₹{pricing.bwPerPage}/pg)
                  </button>
                  <button
                    type="button"
                    onClick={() => setColorMode('color')}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      colorMode === 'color'
                        ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    Color (₹{pricing.colorPerPage}/pg)
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Printing Sides
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSides('single')}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      sides === 'single'
                        ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    Single-Sided
                  </button>
                  <button
                    type="button"
                    onClick={() => setSides('double')}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      sides === 'double'
                        ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    Double-Sided
                  </button>
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Copies
                </label>
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={copies}
                  onChange={(e) =>
                    setCopies(Math.max(1, Number(e.target.value) || 1))
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold dark:border-slate-800 dark:bg-slate-950"
                />
              </div>

              <label className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-800">
                <input
                  type="checkbox"
                  checked={spiralBinding}
                  onChange={(e) => setSpiralBinding(e.target.checked)}
                  className="h-4 w-4 accent-sky-500"
                />
                Spiral Binding (+₹{pricing.spiralBindingFee})
              </label>

              <label className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-800">
                <input
                  type="checkbox"
                  checked={lamination}
                  onChange={(e) => setLamination(e.target.checked)}
                  className="h-4 w-4 accent-sky-500"
                />
                Lamination (+₹{pricing.laminationFee})
              </label>
            </div>
          </div>
        </div>

        {/* Right: Price Summary & Checkout */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white/90 p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Order Summary &amp; Checkout
            </h2>

            <div className="mt-4 space-y-2 rounded-xl bg-slate-50 p-4 text-xs dark:bg-slate-950/70">
              <div className="flex justify-between">
                <span className="text-slate-500">Detected Pages</span>
                <span className="font-semibold">{totalPagesPerCopy}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Copies</span>
                <span className="font-semibold">× {copies}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-extrabold dark:border-slate-800">
                <span>Estimated Total</span>
                <span className="text-emerald-600 dark:text-emerald-400">
                  ₹{calculatedAmount}
                </span>
              </div>
            </div>

            {error ? (
              <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-300">
                {error}
              </div>
            ) : null}

            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Your Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Rohan Sharma"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-800 dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Mobile / WhatsApp Number *
                </label>
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-800 dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Special Instructions (Optional)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Glossy cover sheet, print page 1–5 only"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-800 dark:bg-slate-950"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || files.length === 0}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-sky-500 disabled:opacity-50"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Printer className="h-4 w-4" />
                )}
                {submitting
                  ? 'Uploading & Creating Token...'
                  : `Confirm Print Order (₹${calculatedAmount})`}
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}

'use client';

import {
  ArrowRight,
  CheckCircle2,
  FileText,
  Loader2,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import Link from 'next/link';
import { useRef, useState, type FormEvent } from 'react';
import {
  createCustomerOrder,
  generatePickupCode,
  generateTrackingToken,
  uploadCustomerFiles,
  validateCustomerFile,
} from '@/lib/supabase/operations';
import { formatBytes } from '@/lib/utils/imageCompression';

export function QuickDropFlow() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [firstName, setFirstName] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    pickupCode: string;
    trackingCode: string;
    fileCount: number;
  } | null>(null);

  const handleSelectFiles = (incomingList: FileList | null) => {
    if (!incomingList) return;
    setError(null);
    const next: File[] = [...files];
    for (const file of Array.from(incomingList)) {
      if (next.length >= 5) {
        setError('Maximum 5 files per quick-drop.');
        break;
      }
      const validationError = validateCustomerFile(file);
      if (validationError) {
        setError(validationError);
        continue;
      }
      next.push(file);
    }
    setFiles(next);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!firstName.trim()) {
      setError('Enter your first name so the counter operator can call you.');
      return;
    }
    if (files.length === 0) {
      setError('Select at least 1 document or photo (max 5).');
      return;
    }

    setSubmitting(true);
    try {
      const pickupCode = generatePickupCode();
      const trackingCode = generateTrackingToken('NC');
      const uploaded = await uploadCustomerFiles(files, `drop/${pickupCode}`);

      await createCustomerOrder({
        tracking_code: trackingCode,
        pickup_code: pickupCode,
        order_type: 'drop',
        customer_name: firstName.trim(),
        customer_phone: '',
        service_name: `Counter Quick-Drop (${files.length} file${files.length === 1 ? '' : 's'})`,
        amount: 0,
        print_specs: {
          notes: `Walk-in Quick-Drop • Pickup Code ${pickupCode}`,
        },
        file_urls: uploaded.paths,
      });

      void fetch('/api/notify/new-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token_id: trackingCode,
          pickup_code: pickupCode,
          order_type: 'drop',
          customerName: firstName.trim(),
          serviceName: `Counter Quick-Drop • ${files.length} file(s)`,
          amount: 0,
        }),
      }).catch(() => undefined);

      setResult({
        pickupCode,
        trackingCode,
        fileCount: files.length,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Quick-Drop upload failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-emerald-500/30 bg-white/90 p-8 text-center shadow-xl backdrop-blur-md dark:bg-slate-900/85">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4" />
          Files Delivered to Shop PC
        </div>

        <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Show This 4-Digit Pickup Code at the Counter
        </p>

        <div className="mt-2 rounded-2xl border border-sky-500/30 bg-sky-500/10 py-6">
          <div className="text-6xl font-black tracking-[0.25em] text-sky-600 dark:text-sky-300">
            {result.pickupCode}
          </div>
          <div className="mt-2 text-xs font-medium text-slate-600 dark:text-slate-300">
            Tracking Token: <code>{result.trackingCode}</code> • {result.fileCount}{' '}
            file{result.fileCount === 1 ? '' : 's'}
          </div>
        </div>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              setResult(null);
              setFiles([]);
            }}
            className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
          >
            Drop More Files
          </button>
          <Link
            href={`/track?token=${encodeURIComponent(result.pickupCode)}`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-sky-500"
          >
            Check Drop Status
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="text-center">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs font-semibold text-sky-700 dark:text-sky-300">
          <Upload className="h-3.5 w-3.5" />
          Counter QR Quick-Drop
        </div>
        <h1 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl dark:text-white">
          Send Files Straight to Shop PC
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          No login or WhatsApp number needed. Drop up to 5 files and get an instant 4-digit counter code.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-3xl border border-slate-200 bg-white/90 p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/80"
      >
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Your First Name *
          </label>
          <input
            type="text"
            required
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            placeholder="e.g. Priya"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm dark:border-slate-800 dark:bg-slate-950"
          />
        </div>

        <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-6 text-center dark:border-slate-700 dark:bg-slate-950/60">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="rounded-xl bg-sky-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-sky-500"
          >
            Pick Up to 5 Files ({files.length}/5)
          </button>
          <p className="mt-2 text-[11px] text-slate-500">
            Accepts PDF, JPG, PNG, WebP • Max 15 MB per file (auto-deleted after 2 hours)
          </p>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept=".pdf,image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              handleSelectFiles(e.target.files);
              e.target.value = '';
            }}
          />
        </div>

        {files.length > 0 ? (
          <ul className="space-y-2">
            {files.map((file, idx) => (
              <li
                key={`${file.name}-${idx}`}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <FileText className="h-4 w-4 shrink-0 text-sky-500" />
                  <span className="truncate font-medium">{file.name}</span>
                  <span className="shrink-0 text-[11px] text-slate-400">
                    ({formatBytes(file.size)})
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setFiles((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="rounded p-1 text-rose-500 hover:bg-rose-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        {error ? (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-300">
            {error}
          </div>
        ) : null}

        <button
          type="submit"
          disabled={submitting || files.length === 0}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-emerald-500 disabled:opacity-50"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Upload className="h-4 w-4" />
          )}
          {submitting ? 'Sending to Shop PC...' : 'Send to Shop PC'}
        </button>

        <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
          Private encrypted counter upload • Auto-purged in 2 hours
        </div>
      </form>
    </div>
  );
}

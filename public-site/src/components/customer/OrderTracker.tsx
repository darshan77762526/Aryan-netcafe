'use client';

import { motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  Lock,
  MessageCircle,
  QrCode,
  Search,
} from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { buildWhatsAppUrl } from '@/lib/utils/whatsapp';
import type { SiteSettingsRow } from '@/types/database';
import type { OrderStatus, PublicOrderTrackResult } from '@/types/operations';

interface OrderTrackerProps {
  settings: SiteSettingsRow;
}

const PROGRESS_STEPS: Array<{
  key: 'received' | 'processing' | 'verification' | 'ready';
  label: string;
}> = [
  { key: 'received', label: 'Received' },
  { key: 'processing', label: 'Processing / Applied' },
  { key: 'verification', label: 'Verification' },
  { key: 'ready', label: 'Ready for Pickup' },
];

function getStepIndex(status: OrderStatus): number {
  switch (status) {
    case 'pending':
      return 0;
    case 'processing':
      return 1;
    case 'verification':
    case 'document_missing':
      return 2;
    case 'ready':
    case 'completed':
      return 3;
    default:
      return 0;
  }
}

export function OrderTracker({ settings }: OrderTrackerProps) {
  const searchParams = useSearchParams();
  const initialToken = searchParams.get('token') ?? '';

  const [token, setToken] = useState(initialToken);
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [result, setResult] = useState<PublicOrderTrackResult | null>(null);

  useEffect(() => {
    if (!initialToken) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const response = await fetch('/api/track', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: initialToken, phone: '' }),
        });
        const res = (await response.json().catch(() => ({}))) as {
          order?: PublicOrderTrackResult | null;
        };
        if (cancelled) return;
        setResult(res.order ?? null);
        setSearched(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [initialToken]);

  const handleLookup = async (e: FormEvent) => {
    e.preventDefault();
    if (!token.trim()) return;
    setLoading(true);
    setSearched(false);
    try {
      const response = await fetch('/api/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: token.trim(), phone: phone.trim() }),
      });
      const res = (await response.json().catch(() => ({}))) as {
        order?: PublicOrderTrackResult | null;
      };
      setResult(res.order ?? null);
      setSearched(true);
    } finally {
      setLoading(false);
    }
  };

  const activeStep = result ? getStepIndex(result.status) : 0;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="text-center">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs font-semibold text-sky-700 dark:text-sky-300">
          <QrCode className="h-3.5 w-3.5" />
          Live Order &amp; Application Tracker
        </div>
        <h1 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl dark:text-white">
          Track Print, Quick-Drop &amp; Form Status
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Walk-in Quick-Drop codes need Token only. Print &amp; Form orders require Token + Phone verification.
        </p>
      </div>

      <form
        onSubmit={handleLookup}
        className="grid gap-3 rounded-3xl border border-slate-200 bg-white/90 p-5 shadow-sm sm:grid-cols-12 dark:border-slate-800 dark:bg-slate-900/80"
      >
        <div className="sm:col-span-5">
          <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Token ID / Pickup Code *
          </label>
          <input
            type="text"
            required
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="e.g. NC-4081 or 4829"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-bold uppercase dark:border-slate-800 dark:bg-slate-950"
          />
        </div>

        <div className="sm:col-span-4">
          <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Phone (for Print / Apply)
          </label>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="10 digits or last 4"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm dark:border-slate-800 dark:bg-slate-950"
          />
        </div>

        <div className="flex items-end sm:col-span-3">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-sky-500 disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Search className="h-4 w-4" />
            )}
            Track
          </button>
        </div>
      </form>

      {searched && !result ? (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-6 text-center text-sm text-amber-800 dark:text-amber-200">
          No matching order found. For Print and Form applications, ensure both Token ID and your registered Phone Number match.
        </div>
      ) : null}

      {result ? (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6 rounded-3xl border border-slate-200 bg-white/90 p-6 shadow-md dark:border-slate-800 dark:bg-slate-900/85"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
            <div>
              <div className="flex items-center gap-2">
                <code className="rounded-lg bg-sky-500/15 px-2.5 py-1 text-xs font-extrabold text-sky-700 dark:text-sky-300">
                  {result.tracking_code}
                </code>
                {result.pickup_code ? (
                  <code className="rounded-lg bg-emerald-500/15 px-2.5 py-1 text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                    Pickup #{result.pickup_code}
                  </code>
                ) : null}
                <span className="text-xs font-semibold uppercase text-slate-400">
                  {result.order_type}
                </span>
              </div>
              <h2 className="mt-2 text-lg font-bold text-slate-900 dark:text-white">
                Hi {result.customer_first_name} — {result.service_name}
              </h2>
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                <Clock className="h-3.5 w-3.5" />
                Submitted {new Date(result.created_at).toLocaleString()}
              </p>
            </div>

            {result.file_purged ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                <Lock className="h-3 w-3" />
                Uploaded Files Purged
              </span>
            ) : null}
          </div>

          {/* Document Missing / Cancelled Alert */}
          {result.status === 'document_missing' || result.status === 'cancelled' ? (
            <div className="flex items-start gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-700 dark:text-rose-200">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" />
              <div>
                <div className="font-bold uppercase">
                  {result.status === 'document_missing'
                    ? 'Action Needed: Document Missing / Unclear'
                    : 'Order Cancelled'}
                </div>
                <p className="mt-1">
                  {result.operator_notes ||
                    'Please message our counter on WhatsApp to complete your submission.'}
                </p>
              </div>
            </div>
          ) : null}

          {/* Domino's-Style Animated Progress Stepper */}
          <div className="space-y-3">
            <div className="relative h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <motion.div
                initial={{ width: 0 }}
                animate={{
                  width: `${Math.round(((activeStep + 1) / PROGRESS_STEPS.length) * 100)}%`,
                }}
                transition={{ duration: 0.6, ease: 'easeOut' }}
                className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {PROGRESS_STEPS.map((step, idx) => {
                const done = idx <= activeStep;
                const current = idx === activeStep;
                return (
                  <div
                    key={step.key}
                    className={`rounded-xl border p-3 text-center transition ${
                      current
                        ? 'border-sky-500 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                        : done
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          : 'border-slate-200 text-slate-400 dark:border-slate-800'
                    }`}
                  >
                    <CheckCircle2
                      className={`mx-auto h-4 w-4 ${done ? 'opacity-100' : 'opacity-30'}`}
                    />
                    <div className="mt-1 text-[11px] font-bold">{step.label}</div>
                  </div>
                );
              })}
            </div>
          </div>

          {result.operator_notes && result.status !== 'document_missing' ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-300">
              <strong className="text-slate-900 dark:text-white">
                Counter Note:
              </strong>{' '}
              {result.operator_notes}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
            <span className="text-slate-500">
              Estimated Pickup: {settings.live_status.wait_time_text || '15–20 mins'}
            </span>
            <a
              href={buildWhatsAppUrl(
                settings.branding.whatsapp_number,
                `Hi ${settings.branding.shop_name}, checking status of token ${result.tracking_code}.`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 font-semibold text-white hover:bg-emerald-500"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              Ask on WhatsApp
            </a>
          </div>
        </motion.div>
      ) : null}
    </div>
  );
}

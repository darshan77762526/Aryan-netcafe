'use client';

import {
  Check,
  ClipboardCheck,
  Copy,
  ExternalLink,
  FileText,
  Lock,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { getSignedCustomerFileUrl } from '@/lib/supabase/operations';
import type { ServiceOrderRow } from '@/types/operations';

interface FormViewerPanelProps {
  orders: ServiceOrderRow[];
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function FormViewerPanel({ orders, onNotify }: FormViewerPanelProps) {
  const formSubmissions = useMemo(
    () =>
      orders.filter(
        (order) =>
          order.order_type === 'apply' ||
          Object.keys(order.form_data ?? {}).length > 0
      ),
    [orders]
  );

  const [selectedId, setSelectedId] = useState<string>(
    formSubmissions[0]?.id ?? ''
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const activeOrder =
    formSubmissions.find((o) => o.id === selectedId) ??
    formSubmissions[0] ??
    null;

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500);
    } catch {
      onNotify('error', 'Clipboard access denied by browser.');
    }
  };

  const copyAllFields = async () => {
    if (!activeOrder) return;
    const lines = Object.entries(activeOrder.form_data).map(
      ([k, v]) => `${k.replace(/_/g, ' ')}: ${v}`
    );
    await copyText('__ALL__', lines.join('\n'));
    onNotify('success', 'Copied all applicant form fields to clipboard.');
  };

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-400">
            <ClipboardCheck className="h-3.5 w-3.5" />
            Self-Service Form Viewer
          </div>
          <h2 className="mt-1 text-lg font-bold text-white">
            One-Click Field Copy for Zero-Typo Portal Entry
          </h2>
        </div>

        {activeOrder ? (
          <button
            type="button"
            onClick={copyAllFields}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500"
          >
            {copiedKey === '__ALL__' ? (
              <Check className="h-3.5 w-3.5 text-emerald-300" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            Copy All Details
          </button>
        ) : null}
      </div>

      {formSubmissions.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-400">
          No self-service applicant forms received yet.
        </div>
      ) : (
        <div className="mt-5 grid gap-5 lg:grid-cols-12">
          {/* Submission Selector */}
          <div className="space-y-2 lg:col-span-4">
            {formSubmissions.map((item) => {
              const selected = activeOrder?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`w-full rounded-xl border p-3.5 text-left transition ${
                    selected
                      ? 'border-sky-500 bg-sky-500/10'
                      : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <code className="text-xs font-bold text-sky-300">
                      {item.tracking_code}
                    </code>
                    <span className="text-[11px] uppercase text-slate-400">
                      {item.status}
                    </span>
                  </div>
                  <div className="mt-1 text-sm font-bold text-white">
                    {item.customer_name}
                  </div>
                  <div className="text-xs text-slate-400">
                    {item.service_name}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Submission Field Grid */}
          {activeOrder ? (
            <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-950/70 p-5 lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div>
                  <h3 className="text-base font-bold text-white">
                    {activeOrder.customer_name}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {activeOrder.service_name} • {activeOrder.customer_phone}
                  </p>
                </div>
                <code className="rounded bg-slate-800 px-2.5 py-1 text-xs font-bold text-sky-300">
                  {activeOrder.tracking_code}
                </code>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {Object.entries(activeOrder.form_data).map(([key, value]) => {
                  const isCopied = copiedKey === key;
                  return (
                    <div
                      key={key}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                          {key.replace(/_/g, ' ')}
                        </div>
                        <div className="truncate text-xs font-semibold text-white">
                          {value}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyText(key, value)}
                        aria-label={`Copy ${key}`}
                        className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                          isCopied
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-slate-800 text-slate-200 hover:bg-sky-600 hover:text-white'
                        }`}
                      >
                        {isCopied ? (
                          <>
                            <Check className="h-3 w-3" /> Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" /> Copy
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>

              {activeOrder.file_urls.length > 0 ? (
                <div className="border-t border-slate-800 pt-3">
                  <div className="mb-2 text-xs font-semibold text-slate-300">
                    Attached Applicant Files
                  </div>
                  {activeOrder.file_purged ? (
                    <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-slate-400">
                      <Lock className="h-3.5 w-3.5" />
                      Files auto-purged after 2 hours
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {activeOrder.file_urls.map((url, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={async () => {
                            try {
                              const signed =
                                await getSignedCustomerFileUrl(url);
                              window.open(
                                signed,
                                '_blank',
                                'noopener,noreferrer'
                              );
                            } catch (err) {
                              onNotify(
                                'error',
                                err instanceof Error
                                  ? err.message
                                  : 'Failed to open file.'
                              );
                            }
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-medium text-sky-300 hover:border-sky-500/40"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          Document {idx + 1}
                          <ExternalLink className="h-3 w-3" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}

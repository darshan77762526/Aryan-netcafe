'use client';

import {
  CheckCircle2,
  ExternalLink,
  FileText,
  Lock,
  MessageCircle,
  Printer,
  QrCode,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useMemo, useState } from 'react';
import { getPublicSiteBaseUrl } from '@/lib/env';
import {
  getSignedCustomerFileUrl,
  updateDailyOrder,
} from '@/lib/supabase/operations';
import { buildWhatsAppUrl } from '@/lib/utils/whatsapp';
import type {
  OrderStatus,
  PaymentMode,
  ServiceOrderRow,
} from '@/types/operations';

interface PrintDropQueuePanelProps {
  orders: ServiceOrderRow[];
  shopName: string;
  schemaMissing: boolean;
  source: 'supabase' | 'demo';
  onOrdersChange: (next: ServiceOrderRow[]) => void;
  onRefresh: () => Promise<void>;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

const STATUS_BADGE: Record<OrderStatus, string> = {
  pending: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  processing: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  verification: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  document_missing: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  ready: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  completed: 'bg-slate-800 text-slate-300 border-slate-700',
  cancelled: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
};

export function PrintDropQueuePanel({
  orders,
  shopName,
  schemaMissing,
  source,
  onOrdersChange,
  onRefresh,
  onNotify,
}: PrintDropQueuePanelProps) {
  const [typeFilter, setTypeFilter] = useState<'all' | 'print' | 'drop'>('all');
  const [hideCompleted, setHideCompleted] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showQrPoster, setShowQrPoster] = useState(false);
  const [autoSendRemotePrint, setAutoSendRemotePrint] = useState(true);
  const [autoSendWalkInDrop, setAutoSendWalkInDrop] = useState(false);
  const [manualFallbackLink, setManualFallbackLink] = useState<{
    token: string;
    url: string;
  } | null>(null);
  const dropUrl = `${getPublicSiteBaseUrl()}/drop`;

  const openSignedAttachment = async (pathOrUrl: string) => {
    try {
      const signed = await getSignedCustomerFileUrl(pathOrUrl);
      window.open(signed, '_blank', 'noopener,noreferrer');
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Unable to open attachment.'
      );
    }
  };

  const queueItems = useMemo(() => {
    return orders.filter((order) => {
      const typeOk =
        typeFilter === 'all'
          ? order.order_type === 'print' || order.order_type === 'drop'
          : order.order_type === typeFilter;
      const statusOk =
        !hideCompleted ||
        (order.status !== 'completed' && order.status !== 'cancelled');
      return typeOk && statusOk;
    });
  }, [orders, typeFilter, hideCompleted]);

  const tryAutoSendWhatsapp = async (
    order: ServiceOrderRow,
    nextStatus: OrderStatus
  ) => {
    const autoSendForOrder =
      order.order_type === 'drop' ? autoSendWalkInDrop : autoSendRemotePrint;
    if (
      !autoSendForOrder ||
      !order.customer_phone ||
      (nextStatus !== 'ready' && nextStatus !== 'document_missing')
    ) {
      return;
    }

    const message =
      nextStatus === 'ready'
        ? `Hello ${order.customer_name}, your ${order.service_name} (${order.tracking_code}) at ${shopName} is READY for pickup!`
        : `Hello ${order.customer_name}, update on ${order.tracking_code} (${order.service_name}) at ${shopName}: a document is missing or unclear. Please check at the counter or reply here.`;

    try {
      const response = await fetch('/api/admin/whatsapp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: order.customer_phone,
          text: message,
        }),
      });
      if (response.ok) {
        setManualFallbackLink(null);
        onNotify(
          'success',
          `Auto-sent WhatsApp update to ${order.customer_name}.`
        );
        return;
      }
    } catch {
      // Fall back below
    }

    setManualFallbackLink({
      token: order.tracking_code,
      url: buildWhatsAppUrl(order.customer_phone, message),
    });
    onNotify(
      'error',
      `WhatsApp session offline — use the manual WhatsApp link below for ${order.tracking_code}.`
    );
  };

  const handlePatch = async (
    order: ServiceOrderRow,
    patch: Partial<ServiceOrderRow>
  ) => {
    onOrdersChange(
      orders.map((o) => (o.id === order.id ? { ...o, ...patch } : o))
    );
    const res = await updateDailyOrder(order.id, {
      status: patch.status,
      payment_status: patch.payment_status,
      payment_mode: patch.payment_mode,
    });
    if (res.error) {
      onNotify('error', res.error);
    } else {
      onNotify(
        'success',
        `Updated ${order.tracking_code}${res.persisted ? ' in Postgres' : ' (demo preview)'}.`
      );
      if (patch.status) {
        await tryAutoSendWhatsapp(order, patch.status);
      }
    }
  };

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-400">
            <Printer className="h-3.5 w-3.5" />
            Live Print &amp; Quick-Drop Queue
          </div>
          <h2 className="mt-1 text-lg font-bold text-white">
            Incoming Customer Prints &amp; Dropped Documents
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Source: {source === 'supabase' ? 'Live Supabase Queue' : 'Demo Preview'}
            {schemaMissing
              ? ' — Run supabase/operations_schema.sql to enable live Postgres persistence.'
              : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowQrPoster(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            <QrCode className="h-3.5 w-3.5" />
            Print Counter QR Poster
          </button>

          <button
            type="button"
            onClick={async () => {
              setRefreshing(true);
              try {
                await onRefresh();
              } finally {
                setRefreshing(false);
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
            />
            Refresh Queue
          </button>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['all', 'All Print & Drop'],
              ['print', 'Print Jobs'],
              ['drop', 'Quick-Drop Files'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setTypeFilter(val)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                typeFilter === val
                  ? 'bg-sky-600 text-white'
                  : 'border border-slate-800 bg-slate-950 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-emerald-300">
            <input
              type="checkbox"
              checked={autoSendRemotePrint}
              onChange={(e) => setAutoSendRemotePrint(e.target.checked)}
              className="h-4 w-4 rounded accent-emerald-500"
            />
            Auto-WhatsApp (/print)
          </label>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-300">
            <input
              type="checkbox"
              checked={autoSendWalkInDrop}
              onChange={(e) => setAutoSendWalkInDrop(e.target.checked)}
              className="h-4 w-4 rounded accent-sky-500"
            />
            Auto-WhatsApp (Walk-in /drop)
          </label>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-300">
            <input
              type="checkbox"
              checked={hideCompleted}
              onChange={(e) => setHideCompleted(e.target.checked)}
              className="h-4 w-4 rounded accent-sky-500"
            />
            Hide Completed / Cancelled
          </label>
        </div>
      </div>

      {manualFallbackLink ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
          <span>
            WhatsApp Gateway offline for{' '}
            <strong>{manualFallbackLink.token}</strong> — send manually via
            WhatsApp Web:
          </span>
          <a
            href={manualFallbackLink.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 font-semibold text-white hover:bg-emerald-500"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            Open wa.me Link
          </a>
        </div>
      ) : null}

      {queueItems.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-400">
          No active jobs in this queue filter.
        </div>
      ) : (
        <div className="mt-5 space-y-3">
          {queueItems.map((order) => {
            const waReadyUrl = buildWhatsAppUrl(
              order.customer_phone,
              `Hi ${order.customer_name}, your ${order.service_name} (${order.tracking_code}) is READY for pickup at ${shopName}!`
            );

            return (
              <div
                key={order.id}
                className="rounded-xl border border-slate-800 bg-slate-950/70 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <code className="rounded bg-slate-800 px-2 py-0.5 text-xs font-bold text-sky-300">
                        {order.tracking_code}
                      </code>
                      {order.pickup_code ? (
                        <code className="rounded bg-emerald-500/20 px-2 py-0.5 text-xs font-bold text-emerald-300">
                          Code #{order.pickup_code}
                        </code>
                      ) : null}
                      {order.file_purged ? (
                        <span className="inline-flex items-center gap-1 rounded bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-400">
                          <Lock className="h-2.5 w-2.5" /> Purged
                        </span>
                      ) : null}
                      <span className="inline-flex items-center gap-1 rounded-md bg-indigo-500/15 px-2 py-0.5 text-[11px] font-semibold text-indigo-300">
                        {order.order_type === 'print' ? (
                          <Printer className="h-3 w-3" />
                        ) : (
                          <Upload className="h-3 w-3" />
                        )}
                        {order.order_type.toUpperCase()}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase ${STATUS_BADGE[order.status]}`}
                      >
                        {order.status}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          order.payment_status === 'paid'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-rose-500/15 text-rose-300'
                        }`}
                      >
                        {order.payment_status === 'paid'
                          ? `PAID (${order.payment_mode.toUpperCase()}) • ₹${order.amount}`
                          : `UNPAID • ₹${order.amount}`}
                      </span>
                    </div>

                    <h3 className="mt-2 text-sm font-bold text-white">
                      {order.customer_name} — {order.service_name}
                    </h3>
                    <p className="text-xs text-slate-400">
                      Phone: {order.customer_phone || 'Not provided'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {order.status === 'pending' ? (
                      <button
                        type="button"
                        onClick={() =>
                          handlePatch(order, { status: 'processing' })
                        }
                        className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-500"
                      >
                        Start Job
                      </button>
                    ) : null}

                    {order.status !== 'ready' && order.status !== 'completed' ? (
                      <button
                        type="button"
                        onClick={() => handlePatch(order, { status: 'ready' })}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                      >
                        Mark Ready
                      </button>
                    ) : null}

                    {order.status !== 'document_missing' &&
                    order.status !== 'completed' ? (
                      <button
                        type="button"
                        onClick={() =>
                          handlePatch(order, { status: 'document_missing' })
                        }
                        className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/20"
                      >
                        Doc Missing
                      </button>
                    ) : null}

                    {order.status !== 'completed' ? (
                      <button
                        type="button"
                        onClick={() =>
                          handlePatch(order, { status: 'completed' })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                        Delivered
                      </button>
                    ) : null}

                    {order.payment_status !== 'paid' ? (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            handlePatch(order, {
                              payment_status: 'paid',
                              payment_mode: 'cash' as PaymentMode,
                            })
                          }
                          className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-amber-300"
                        >
                          Paid Cash
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handlePatch(order, {
                              payment_status: 'paid',
                              payment_mode: 'upi' as PaymentMode,
                            })
                          }
                          className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-300"
                        >
                          Paid UPI
                        </button>
                      </>
                    ) : null}

                    {order.customer_phone ? (
                      <a
                        href={waReadyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600/20 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-600/30"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        Notify Ready
                      </a>
                    ) : null}
                  </div>
                </div>

                {/* Print Specifications & Attached Files */}
                <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-slate-300">
                  {order.print_specs.color_mode ? (
                    <span className="rounded bg-slate-900 px-2 py-1 border border-slate-800">
                      Mode: {order.print_specs.color_mode.toUpperCase()}
                    </span>
                  ) : null}
                  {order.print_specs.sides ? (
                    <span className="rounded bg-slate-900 px-2 py-1 border border-slate-800">
                      Sides: {order.print_specs.sides}
                    </span>
                  ) : null}
                  {order.print_specs.copies ? (
                    <span className="rounded bg-slate-900 px-2 py-1 border border-slate-800">
                      Copies: {order.print_specs.copies}
                    </span>
                  ) : null}
                  {order.print_specs.binding ? (
                    <span className="rounded bg-slate-900 px-2 py-1 border border-slate-800">
                      {order.print_specs.binding}
                    </span>
                  ) : null}
                  {order.print_specs.notes ? (
                    <span className="rounded bg-slate-900 px-2 py-1 border border-slate-800 text-amber-200">
                      Note: {order.print_specs.notes}
                    </span>
                  ) : null}
                </div>

                {order.file_urls.length > 0 ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {order.file_purged ? (
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 text-xs text-slate-400">
                        <Lock className="h-3.5 w-3.5" />
                        Files auto-deleted after 2 hours
                      </span>
                    ) : (
                      order.file_urls.map((fileUrl, idx) => (
                        <button
                          key={`${fileUrl}-${idx}`}
                          type="button"
                          onClick={() => openSignedAttachment(fileUrl)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 text-xs font-medium text-sky-300 hover:border-sky-500/40"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          Attachment {idx + 1}
                          <ExternalLink className="h-3 w-3" />
                        </button>
                      ))
                    )}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      {/* Printable Counter QR Poster Modal for /drop */}
      {showQrPoster ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-xs"
          onClick={() => setShowQrPoster(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-slate-700 bg-white p-8 text-center text-slate-900 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-sky-700">
                Counter Quick-Drop QR
              </span>
              <button
                type="button"
                onClick={() => setShowQrPoster(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 print:hidden"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <h3 className="mt-3 text-xl font-extrabold text-slate-950">
              {shopName}
            </h3>
            <p className="mt-1 text-xs font-medium text-slate-600">
              Scan to send PDFs or photos straight to the counter PC — No WhatsApp needed!
            </p>

            <div className="my-5 inline-flex rounded-2xl border-2 border-slate-200 bg-white p-4">
              <QRCodeSVG value={dropUrl} size={210} level="M" />
            </div>

            <p className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-mono font-semibold text-slate-700">
              {dropUrl}
            </p>

            <div className="mt-5 flex justify-center gap-2 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-500"
              >
                <Printer className="h-4 w-4" />
                Print Poster
              </button>
              <button
                type="button"
                onClick={() => setShowQrPoster(false)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}

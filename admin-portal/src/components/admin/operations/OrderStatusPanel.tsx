'use client';

import { MessageCircle, PackageCheck, Save, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { updateDailyOrder } from '@/lib/supabase/operations';
import { buildWhatsAppUrl } from '@/lib/utils/whatsapp';
import type {
  OrderStatus,
  PaymentMode,
  PaymentStatus,
  ServiceOrderRow,
} from '@/types/operations';

interface OrderStatusPanelProps {
  orders: ServiceOrderRow[];
  shopName: string;
  onOrdersChange: (next: ServiceOrderRow[]) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function OrderStatusPanel({
  orders,
  shopName,
  onOrdersChange,
  onNotify,
}: OrderStatusPanelProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [autoSendWhatsapp, setAutoSendWhatsapp] = useState(true);
  const [manualFallback, setManualFallback] = useState<{
    token: string;
    url: string;
  } | null>(null);
  const [drafts, setDrafts] = useState<
    Record<
      string,
      {
        status: OrderStatus;
        payment_status: PaymentStatus;
        payment_mode: PaymentMode;
        amount: number;
        operator_notes: string;
      }
    >
  >({});

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((order) => {
      const statusOk = statusFilter === 'all' || order.status === statusFilter;
      const textOk =
        !q ||
        order.tracking_code.toLowerCase().includes(q) ||
        order.customer_name.toLowerCase().includes(q) ||
        order.customer_phone.toLowerCase().includes(q) ||
        order.service_name.toLowerCase().includes(q);
      return statusOk && textOk;
    });
  }, [orders, query, statusFilter]);

  const getDraft = (order: ServiceOrderRow) =>
    drafts[order.id] ?? {
      status: order.status,
      payment_status: order.payment_status,
      payment_mode: order.payment_mode,
      amount: order.amount,
      operator_notes: order.operator_notes,
    };

  const setDraftField = (
    order: ServiceOrderRow,
    patch: Partial<{
      status: OrderStatus;
      payment_status: PaymentStatus;
      payment_mode: PaymentMode;
      amount: number;
      operator_notes: string;
    }>
  ) => {
    const current = getDraft(order);
    setDrafts((prev) => ({
      ...prev,
      [order.id]: { ...current, ...patch },
    }));
  };

  const handleSave = async (order: ServiceOrderRow) => {
    const draft = getDraft(order);
    onOrdersChange(
      orders.map((o) => (o.id === order.id ? { ...o, ...draft } : o))
    );
    const res = await updateDailyOrder(order.id, draft);
    if (res.error) {
      onNotify('error', res.error);
      return;
    }

    onNotify(
      'success',
      `Saved status for ${order.tracking_code}${res.persisted ? '' : ' (demo preview)'}.`
    );

    if (
      autoSendWhatsapp &&
      order.customer_phone &&
      (draft.status === 'ready' || draft.status === 'document_missing')
    ) {
      const msg =
        draft.status === 'ready'
          ? `Hello ${order.customer_name}, your ${order.service_name} (${order.tracking_code}) at ${shopName} is READY for pickup!${draft.operator_notes ? ` Note: ${draft.operator_notes}` : ''}`
          : `Hello ${order.customer_name}, update on ${order.tracking_code} (${order.service_name}) at ${shopName}: a document is missing or unclear.${draft.operator_notes ? ` Details: ${draft.operator_notes}` : ''}`;

      try {
        const resp = await fetch('/api/admin/whatsapp/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: order.customer_phone, text: msg }),
        });
        if (resp.ok) {
          setManualFallback(null);
          onNotify(
            'success',
            `Auto-sent WhatsApp alert to ${order.customer_name}.`
          );
          return;
        }
      } catch {
        // Fall through to manual fallback
      }

      setManualFallback({
        token: order.tracking_code,
        url: buildWhatsAppUrl(order.customer_phone, msg),
      });
      onNotify(
        'error',
        `WhatsApp Gateway offline — click the wa.me fallback link for ${order.tracking_code}.`
      );
    }
  };

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-400">
            <PackageCheck className="h-3.5 w-3.5" />
            Order Status Manager
          </div>
          <h2 className="mt-1 text-lg font-bold text-white">
            Search Tokens, Update Progress &amp; Notify Customers
          </h2>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by token (CS-4081), customer name, or phone..."
            className="w-full rounded-xl border border-slate-800 bg-slate-950 py-2 pl-9 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as 'all' | OrderStatus)
          }
          className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs font-semibold text-white"
        >
          <option value="all">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="processing">Processing</option>
          <option value="verification">Verification</option>
          <option value="document_missing">Document Missing</option>
          <option value="ready">Ready for Pickup</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>

        <label className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs font-semibold text-emerald-300">
          <input
            type="checkbox"
            checked={autoSendWhatsapp}
            onChange={(e) => setAutoSendWhatsapp(e.target.checked)}
            className="h-4 w-4 rounded accent-emerald-500"
          />
          Auto-Send WhatsApp Update
        </label>
      </div>

      {manualFallback ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
          <span>
            WhatsApp session offline for <strong>{manualFallback.token}</strong>{' '}
            — open manual chat:
          </span>
          <a
            href={manualFallback.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 font-semibold text-white hover:bg-emerald-500"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            Send via wa.me
          </a>
        </div>
      ) : null}

      <div className="mt-5 space-y-3">
        {filtered.map((order) => {
          const draft = getDraft(order);
          const waUpdateUrl = buildWhatsAppUrl(
            order.customer_phone,
            `Hello ${order.customer_name}, update on your ${shopName} order ${order.tracking_code} (${order.service_name}): Status is now *${draft.status.toUpperCase()}*.${draft.operator_notes ? `\nNote: ${draft.operator_notes}` : ''}`
          );

          return (
            <div
              key={order.id}
              className="rounded-xl border border-slate-800 bg-slate-950/70 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <code className="rounded bg-slate-800 px-2 py-0.5 text-xs font-bold text-sky-300">
                      {order.tracking_code}
                    </code>
                    <span className="text-sm font-bold text-white">
                      {order.customer_name}
                    </span>
                    <span className="text-xs text-slate-400">
                      ({order.customer_phone || 'No phone'})
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs text-slate-400">
                    {order.service_name}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {order.customer_phone ? (
                    <a
                      href={waUpdateUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600/20 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-600/30"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      WhatsApp Update
                    </a>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => handleSave(order)}
                    className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-500"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Update
                  </button>
                </div>
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-4">
                <select
                  value={draft.status}
                  onChange={(e) =>
                    setDraftField(order, {
                      status: e.target.value as OrderStatus,
                    })
                  }
                  className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-2 text-xs text-white"
                >
                  <option value="pending">Pending</option>
                  <option value="processing">Processing</option>
                  <option value="verification">Verification</option>
                  <option value="document_missing">Document Missing</option>
                  <option value="ready">Ready for Pickup</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>

                <select
                  value={draft.payment_status}
                  onChange={(e) =>
                    setDraftField(order, {
                      payment_status: e.target.value as PaymentStatus,
                    })
                  }
                  className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-2 text-xs text-white"
                >
                  <option value="unpaid">Unpaid</option>
                  <option value="paid">Paid</option>
                </select>

                <select
                  value={draft.payment_mode}
                  onChange={(e) =>
                    setDraftField(order, {
                      payment_mode: e.target.value as PaymentMode,
                    })
                  }
                  className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-2 text-xs text-white"
                >
                  <option value="pending">Mode: Pending</option>
                  <option value="cash">Mode: Cash</option>
                  <option value="upi">Mode: UPI</option>
                </select>

                <input
                  type="number"
                  min={0}
                  value={draft.amount}
                  onChange={(e) =>
                    setDraftField(order, {
                      amount: Number(e.target.value) || 0,
                    })
                  }
                  placeholder="Amount (₹)"
                  className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-2 text-xs text-white"
                />

                <input
                  type="text"
                  value={draft.operator_notes}
                  onChange={(e) =>
                    setDraftField(order, { operator_notes: e.target.value })
                  }
                  placeholder="Operator notes (e.g. Need clearer signature scan)"
                  className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white sm:col-span-4"
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

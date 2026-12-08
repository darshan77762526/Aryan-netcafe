'use client';

import {
  Download,
  IndianRupee,
  Loader2,
  Plus,
  Trash2,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import {
  createLedgerEntry,
  deleteLedgerEntry,
} from '@/lib/supabase/operations';
import type {
  LedgerEntryRow,
  LedgerEntryType,
  LedgerPaymentMode,
} from '@/types/operations';

interface LedgerPanelProps {
  entries: LedgerEntryRow[];
  schemaMissing: boolean;
  onEntriesChange: (next: LedgerEntryRow[]) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function LedgerPanel({
  entries,
  schemaMissing,
  onEntriesChange,
  onNotify,
}: LedgerPanelProps) {
  const [modeFilter, setModeFilter] = useState<'all' | LedgerPaymentMode>(
    'all'
  );
  const [entryType, setEntryType] = useState<LedgerEntryType>('income');
  const [paymentMode, setPaymentMode] = useState<LedgerPaymentMode>('upi');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Exam & Job Forms');
  const [description, setDescription] = useState('');
  const [entryDate, setEntryDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [submitting, setSubmitting] = useState(false);

  const summary = useMemo(() => {
    let cashIn = 0;
    let cashOut = 0;
    let upiIn = 0;
    let upiOut = 0;

    for (const row of entries) {
      if (row.payment_mode === 'cash') {
        if (row.entry_type === 'income') cashIn += row.amount;
        else cashOut += row.amount;
      } else {
        if (row.entry_type === 'income') upiIn += row.amount;
        else upiOut += row.amount;
      }
    }

    return {
      cashNet: cashIn - cashOut,
      upiNet: upiIn - upiOut,
      totalIncome: cashIn + upiIn,
      totalExpense: cashOut + upiOut,
    };
  }, [entries]);

  const filtered = useMemo(() => {
    if (modeFilter === 'all') return entries;
    return entries.filter((e) => e.payment_mode === modeFilter);
  }, [entries, modeFilter]);

  const handleAddEntry = async (e: FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      onNotify('error', 'Enter a valid positive amount.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await createLedgerEntry({
        entry_type: entryType,
        payment_mode: paymentMode,
        amount: numericAmount,
        category: category.trim() || 'Walk-in Service',
        description: description.trim() || 'Counter entry',
        entry_date: entryDate,
      });

      onEntriesChange([result.row, ...entries]);
      setAmount('');
      setDescription('');
      onNotify(
        'success',
        `Added ₹${numericAmount} (${paymentMode.toUpperCase()}) ${result.persisted ? 'to ledger' : '(demo session)'}.`
      );
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Failed to add ledger entry.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteLedgerEntry(id);
      onEntriesChange(entries.filter((row) => row.id !== id));
      onNotify('success', 'Ledger entry removed.');
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Failed to delete ledger entry.'
      );
    }
  };

  const handleExportCsv = () => {
    const header = 'Date,Type,Mode,Amount,Category,Description\n';
    const rows = filtered
      .map(
        (r) =>
          `${r.entry_date},${r.entry_type},${r.payment_mode},${r.amount},"${r.category.replace(/"/g, '""')}","${r.description.replace(/"/g, '""')}"`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `netcafe-ledger-${entryDate}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-400">
              <IndianRupee className="h-3.5 w-3.5" />
              Cash vs. UPI Ledger
            </div>
            <h2 className="mt-1 text-lg font-bold text-white">
              Daily Counter Reconciliation &amp; Expense Register
            </h2>
            {schemaMissing ? (
              <p className="mt-0.5 text-xs text-amber-300">
                Run <code>supabase/operations_schema.sql</code> to persist
                ledger rows in Postgres.
              </p>
            ) : null}
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5 text-sky-400" />
            Export CSV
          </button>
        </div>

        {/* Summary Cards */}
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
            <div className="text-xs text-slate-400">Net Cash Drawer</div>
            <div className="mt-1 text-2xl font-bold text-amber-300">
              ₹{summary.cashNet.toFixed(0)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
            <div className="text-xs text-slate-400">Net UPI Bank</div>
            <div className="mt-1 text-2xl font-bold text-indigo-300">
              ₹{summary.upiNet.toFixed(0)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
            <div className="text-xs text-slate-400">Total Income</div>
            <div className="mt-1 text-2xl font-bold text-emerald-400">
              ₹{summary.totalIncome.toFixed(0)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
            <div className="text-xs text-slate-400">Total Expenses</div>
            <div className="mt-1 text-2xl font-bold text-rose-400">
              ₹{summary.totalExpense.toFixed(0)}
            </div>
          </div>
        </div>

        {/* Add Entry Form */}
        <form
          onSubmit={handleAddEntry}
          className="mt-6 grid gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-4 sm:grid-cols-6"
        >
          <select
            value={entryType}
            onChange={(e) => setEntryType(e.target.value as LedgerEntryType)}
            className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-2 text-xs font-semibold text-white"
          >
            <option value="income">+ Income</option>
            <option value="expense">- Expense</option>
          </select>

          <select
            value={paymentMode}
            onChange={(e) =>
              setPaymentMode(e.target.value as LedgerPaymentMode)
            }
            className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-2 text-xs font-semibold text-white"
          >
            <option value="upi">UPI</option>
            <option value="cash">Cash</option>
          </select>

          <input
            type="number"
            min={1}
            step="0.01"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Amount ₹"
            className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white"
          />

          <input
            type="text"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="Category"
            className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white"
          />

          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Description / Customer..."
            className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white"
          />

          <div className="flex gap-2">
            <input
              type="date"
              value={entryDate}
              onChange={(e) => setEntryDate(e.target.value)}
              className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2 py-2 text-xs text-white"
            />
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-sky-600 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              Add
            </button>
          </div>
        </form>

        {/* Filter & Entries Table */}
        <div className="mt-5 flex gap-2">
          {(['all', 'cash', 'upi'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setModeFilter(m)}
              className={`rounded-full px-3 py-1 text-xs font-semibold uppercase ${
                modeFilter === m
                  ? 'bg-sky-600 text-white'
                  : 'border border-slate-800 bg-slate-950 text-slate-300'
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        <div className="mt-4 space-y-2">
          {filtered.map((row) => (
            <div
              key={row.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3 text-xs"
            >
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-slate-400">{row.entry_date}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                    row.payment_mode === 'upi'
                      ? 'bg-indigo-500/15 text-indigo-300'
                      : 'bg-amber-500/15 text-amber-300'
                  }`}
                >
                  {row.payment_mode}
                </span>
                <span className="font-semibold text-white">{row.category}</span>
                <span className="text-slate-400">— {row.description}</span>
              </div>

              <div className="flex items-center gap-3">
                <span
                  className={`text-sm font-bold ${
                    row.entry_type === 'income'
                      ? 'text-emerald-400'
                      : 'text-rose-400'
                  }`}
                >
                  {row.entry_type === 'income' ? '+' : '-'}₹{row.amount}
                </span>
                <button
                  type="button"
                  onClick={() => handleDelete(row.id)}
                  aria-label="Delete ledger entry"
                  className="rounded p-1 text-slate-500 hover:bg-rose-500/15 hover:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

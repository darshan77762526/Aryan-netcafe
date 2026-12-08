'use client';

import { BellRing, Loader2, Pencil, Plus, Save, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ConfirmDeleteButton } from '@/components/admin/shared/ConfirmDeleteButton';
import { triggerLandingPageRevalidation } from '@/lib/revalidate';
import { deleteExamAlert, saveExamAlert } from '@/lib/supabase/mutations';
import type { ExamAlertInput, ExamAlertRow } from '@/types/database';

interface AlertsManagerProps {
  alerts: ExamAlertRow[];
  supabaseConfigured: boolean;
  onChange: (next: ExamAlertRow[]) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
  onRegisterSaveHandler?: (handler: (() => Promise<void>) | null) => void;
}

const EMPTY_ALERT_DRAFT: ExamAlertInput = {
  title: '',
  category: 'Central Govt / SSC',
  last_date: null,
  details: '',
  link_url: '',
  is_active: true,
};

export function AlertsManager({
  alerts,
  supabaseConfigured,
  onChange,
  onNotify,
  onRegisterSaveHandler,
}: AlertsManagerProps) {
  const [editing, setEditing] = useState<ExamAlertInput | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!editing) return;
    if (!supabaseConfigured) {
      onNotify('error', 'Configure Supabase in .env.local before saving.');
      return;
    }
    if (!editing.title.trim()) {
      onNotify('error', 'Alert title is required.');
      return;
    }

    setSaving(true);
    try {
      const saved = await saveExamAlert({
        ...editing,
        title: editing.title.trim(),
        category: editing.category.trim() || 'General',
        last_date: editing.last_date || null,
      });

      const isUpdate =
        editing.id &&
        !editing.id.startsWith('fallback-') &&
        alerts.some((a) => a.id === editing.id);

      const nextList = isUpdate
        ? alerts.map((a) => (a.id === saved.id ? saved : a))
        : [saved, ...alerts.filter((a) => a.id !== editing.id)];

      onChange(nextList);
      await triggerLandingPageRevalidation();
      setEditing(null);
      onNotify('success', `Exam alert "${saved.title}" published.`);
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Failed to save exam alert.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (alert: ExamAlertRow) => {
    if (!supabaseConfigured || alert.id.startsWith('fallback-')) {
      onNotify('error', 'Seed default demo data or add a live alert first.');
      return;
    }
    try {
      const updated = await saveExamAlert({
        ...alert,
        is_active: !alert.is_active,
      });
      onChange(alerts.map((a) => (a.id === updated.id ? updated : a)));
      await triggerLandingPageRevalidation();
      onNotify(
        'success',
        `"${updated.title}" ${updated.is_active ? 'enabled' : 'hidden'}.`
      );
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Failed to toggle alert.'
      );
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteExamAlert(id);
      onChange(alerts.filter((a) => a.id !== id));
      await triggerLandingPageRevalidation();
      onNotify('success', 'Exam alert deleted.');
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Failed to delete alert.'
      );
    }
  };

  const saveRef = useRef<() => Promise<void>>(async () => {});
  useEffect(() => {
    saveRef.current = async () => {
      if (editing) {
        await handleSave();
      } else {
        await triggerLandingPageRevalidation();
        onNotify('success', 'Exam alerts synced & live landing page revalidated.');
      }
    };
  });
  useEffect(() => {
    if (!onRegisterSaveHandler) return;
    onRegisterSaveHandler(() => saveRef.current());
    return () => onRegisterSaveHandler(null);
  }, [onRegisterSaveHandler]);

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-400">
            <BellRing className="h-3.5 w-3.5" />
            Exam Alerts Ticker Manager
          </div>
          <h2 className="mt-1 text-lg font-bold text-white">
            Exam, Scholarship &amp; Scheme Deadlines
          </h2>
        </div>

        <button
          type="button"
          disabled={!supabaseConfigured}
          onClick={() => setEditing({ ...EMPTY_ALERT_DRAFT })}
          className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          Add Exam Alert
        </button>
      </div>

      {editing ? (
        <div className="mt-5 rounded-2xl border border-sky-500/40 bg-slate-950 p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">
              {editing.id ? 'Edit Exam Alert' : 'New Exam Alert'}
            </h3>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Title *
              </label>
              <input
                type="text"
                value={editing.title}
                onChange={(e) =>
                  setEditing({ ...editing, title: e.target.value })
                }
                placeholder="e.g. SSC CGL 2026 Tier-1 Application"
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Category
              </label>
              <input
                type="text"
                value={editing.category}
                onChange={(e) =>
                  setEditing({ ...editing, category: e.target.value })
                }
                placeholder="Central Govt / MPSC / Scholarship"
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Last Date (leave empty if ongoing)
              </label>
              <input
                type="date"
                value={editing.last_date ?? ''}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    last_date: e.target.value || null,
                  })
                }
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Official Website / Notification URL
              </label>
              <input
                type="url"
                value={editing.link_url}
                onChange={(e) =>
                  setEditing({ ...editing, link_url: e.target.value })
                }
                placeholder="https://ssc.gov.in"
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Details &amp; Documents Note
              </label>
              <textarea
                rows={2}
                value={editing.details}
                onChange={(e) =>
                  setEditing({ ...editing, details: e.target.value })
                }
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-200">
              <input
                type="checkbox"
                checked={editing.is_active}
                onChange={(e) =>
                  setEditing({ ...editing, is_active: e.target.checked })
                }
                className="h-4 w-4 rounded accent-sky-500"
              />
              Active on Landing Page
            </label>
          </div>

          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-5 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Save Alert
            </button>
          </div>
        </div>
      ) : null}

      <div className="mt-5 space-y-2.5">
        {alerts.map((alert) => (
          <div
            key={alert.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-4"
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-300">
                  {alert.category}
                </span>
                <span className="text-xs text-slate-400">
                  {alert.last_date ? `Last Date: ${alert.last_date}` : 'Rolling'}
                </span>
              </div>
              <h3 className="mt-1 text-sm font-bold text-white">
                {alert.title}
              </h3>
              {alert.details ? (
                <p className="mt-0.5 text-xs text-slate-400">{alert.details}</p>
              ) : null}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleToggle(alert)}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold ${
                  alert.is_active
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {alert.is_active ? 'Active' : 'Hidden'}
              </button>
              <button
                type="button"
                onClick={() => setEditing({ ...alert })}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-slate-800"
              >
                <Pencil className="h-3 w-3" /> Edit
              </button>
              <ConfirmDeleteButton
                onConfirm={() => handleDelete(alert.id)}
                disabled={alert.id.startsWith('fallback-')}
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

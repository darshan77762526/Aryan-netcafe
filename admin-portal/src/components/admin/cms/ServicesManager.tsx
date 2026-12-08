'use client';

import {
  ArrowDown,
  ArrowUp,
  Layers,
  Loader2,
  Pencil,
  Plus,
  Save,
  Star,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ConfirmDeleteButton } from '@/components/admin/shared/ConfirmDeleteButton';
import { TagListBuilder } from '@/components/admin/shared/TagListBuilder';
import {
  AVAILABLE_ICON_NAMES,
  DynamicIcon,
} from '@/components/common/DynamicIcon';
import { triggerLandingPageRevalidation } from '@/lib/revalidate';
import { deleteService, saveService } from '@/lib/supabase/mutations';
import type { ServiceInput, ServiceRow } from '@/types/database';

interface ServicesManagerProps {
  services: ServiceRow[];
  supabaseConfigured: boolean;
  onChange: (next: ServiceRow[]) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
  onRegisterSaveHandler?: (handler: (() => Promise<void>) | null) => void;
}

const EMPTY_SERVICE_DRAFT: ServiceInput = {
  name: '',
  category: 'Exam & Job Forms',
  price_text: '₹100 onwards',
  turnaround_time: '15 Mins',
  icon_name: 'FileText',
  description: '',
  required_documents: ['Aadhaar Card'],
  action_route: '/apply',
  is_featured: false,
  is_active: true,
  sort_order: 1,
};

export function ServicesManager({
  services,
  supabaseConfigured,
  onChange,
  onNotify,
  onRegisterSaveHandler,
}: ServicesManagerProps) {
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<ServiceInput | null>(null);
  const [saving, setSaving] = useState(false);

  const sortedServices = useMemo(
    () => [...services].sort((a, b) => a.sort_order - b.sort_order),
    [services]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sortedServices;
    return sortedServices.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
    );
  }, [sortedServices, search]);

  const startCreate = () => {
    setEditing({
      ...EMPTY_SERVICE_DRAFT,
      sort_order: sortedServices.length + 1,
    });
  };

  const handleSave = async () => {
    if (!editing) return;
    if (!supabaseConfigured) {
      onNotify('error', 'Configure Supabase in .env.local before saving.');
      return;
    }
    if (!editing.name.trim()) {
      onNotify('error', 'Service name is required.');
      return;
    }

    setSaving(true);
    try {
      const saved = await saveService({
        ...editing,
        name: editing.name.trim(),
        category: editing.category.trim() || 'General',
        required_documents: editing.required_documents
          .map((d) => d.trim())
          .filter(Boolean),
      });

      const isUpdate =
        editing.id &&
        !editing.id.startsWith('fallback-') &&
        services.some((s) => s.id === editing.id);

      const nextList = isUpdate
        ? services.map((s) => (s.id === saved.id ? saved : s))
        : [...services.filter((s) => s.id !== editing.id), saved];

      onChange(nextList);
      await triggerLandingPageRevalidation();
      setEditing(null);
      onNotify('success', `Saved service "${saved.name}" and published to /.`);
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Failed to save service.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (service: ServiceRow) => {
    if (!supabaseConfigured || service.id.startsWith('fallback-')) {
      onNotify(
        'error',
        'Seed default demo data or create a live DB record first.'
      );
      return;
    }
    try {
      const updated = await saveService({
        ...service,
        is_active: !service.is_active,
      });
      onChange(services.map((s) => (s.id === updated.id ? updated : s)));
      await triggerLandingPageRevalidation();
      onNotify(
        'success',
        `${updated.name} is now ${updated.is_active ? 'visible' : 'hidden'}.`
      );
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Failed to update visibility.'
      );
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    if (!supabaseConfigured) return;
    const target = index + direction;
    if (target < 0 || target >= sortedServices.length) return;
    const current = sortedServices[index];
    const swapWith = sortedServices[target];
    if (
      current.id.startsWith('fallback-') ||
      swapWith.id.startsWith('fallback-')
    ) {
      onNotify('error', 'Seed default demo data before reordering DB rows.');
      return;
    }

    try {
      const [u1, u2] = await Promise.all([
        saveService({ ...current, sort_order: target + 1 }),
        saveService({ ...swapWith, sort_order: index + 1 }),
      ]);
      onChange(
        services.map((s) => (s.id === u1.id ? u1 : s.id === u2.id ? u2 : s))
      );
      await triggerLandingPageRevalidation();
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Failed to reorder services.'
      );
    }
  };

  const handleDelete = async (id: string) => {
    if (id.startsWith('fallback-')) {
      onNotify('error', 'Fallback items disappear once live DB rows exist.');
      return;
    }
    try {
      await deleteService(id);
      onChange(services.filter((s) => s.id !== id));
      await triggerLandingPageRevalidation();
      onNotify('success', 'Service deleted and landing page refreshed.');
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Failed to delete service.'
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
        onNotify('success', 'Services synced & live landing page revalidated.');
      }
    };
  });
  useEffect(() => {
    if (!onRegisterSaveHandler) return;
    onRegisterSaveHandler(() => saveRef.current());
    return () => onRegisterSaveHandler(null);
  }, [onRegisterSaveHandler]);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-400">
              <Layers className="h-3.5 w-3.5" />
              Services &amp; Rates Manager
            </div>
            <h2 className="mt-1 text-lg font-bold text-white">
              Rates, Categories &amp; Required Documents Checklists
            </h2>
          </div>

          <button
            type="button"
            onClick={startCreate}
            disabled={!supabaseConfigured}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-sky-500 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Add Service
          </button>
        </div>

        {/* Service Editor Modal / Inline Drawer */}
        {editing ? (
          <div className="mt-5 rounded-2xl border border-sky-500/40 bg-slate-950 p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">
                {editing.id ? 'Edit Service' : 'New Service'}
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  Service Name *
                </label>
                <input
                  type="text"
                  value={editing.name}
                  onChange={(e) =>
                    setEditing({ ...editing, name: e.target.value })
                  }
                  placeholder="e.g. PAN Card New / Correction"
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
                  placeholder="e.g. Govt & CSC Services"
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  Price Text
                </label>
                <input
                  type="text"
                  value={editing.price_text}
                  onChange={(e) =>
                    setEditing({ ...editing, price_text: e.target.value })
                  }
                  placeholder="e.g. ₹150 + Govt Fee"
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  Turnaround Time
                </label>
                <input
                  type="text"
                  value={editing.turnaround_time}
                  onChange={(e) =>
                    setEditing({ ...editing, turnaround_time: e.target.value })
                  }
                  placeholder="e.g. 15–20 Mins"
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  Icon
                </label>
                <div className="flex items-center gap-2">
                  <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-sky-400">
                    <DynamicIcon name={editing.icon_name} className="h-5 w-5" />
                  </div>
                  <select
                    value={editing.icon_name}
                    onChange={(e) =>
                      setEditing({ ...editing, icon_name: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                  >
                    {AVAILABLE_ICON_NAMES.map((icon) => (
                      <option key={icon} value={icon}>
                        {icon}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  Action Route (Optional)
                </label>
                <input
                  type="text"
                  value={editing.action_route}
                  onChange={(e) =>
                    setEditing({ ...editing, action_route: e.target.value })
                  }
                  placeholder="/apply, /print, /tools, or #contact"
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={editing.description}
                  onChange={(e) =>
                    setEditing({ ...editing, description: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <TagListBuilder
                  label="Required Documents Checklist"
                  items={editing.required_documents}
                  onChange={(docs) =>
                    setEditing({ ...editing, required_documents: docs })
                  }
                  placeholder="Add required document (e.g. Aadhaar Card, 10th Marksheet)..."
                  helperText="Customers can check off these documents on the landing page before visiting."
                />
              </div>

              <div className="flex flex-wrap items-center gap-5 md:col-span-2">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-200">
                  <input
                    type="checkbox"
                    checked={editing.is_featured}
                    onChange={(e) =>
                      setEditing({ ...editing, is_featured: e.target.checked })
                    }
                    className="h-4 w-4 rounded accent-sky-500"
                  />
                  Featured / Popular Badge
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-200">
                  <input
                    type="checkbox"
                    checked={editing.is_active}
                    onChange={(e) =>
                      setEditing({ ...editing, is_active: e.target.checked })
                    }
                    className="h-4 w-4 rounded accent-sky-500"
                  />
                  Visible on Landing Page
                </label>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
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
                Save Service
              </button>
            </div>
          </div>
        ) : null}

        <div className="mt-5">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter services by name or category..."
            className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2 text-xs text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none sm:max-w-xs"
          />
        </div>

        <div className="mt-4 space-y-2.5">
          {filtered.map((service, idx) => (
            <div
              key={service.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-4"
            >
              <div className="flex min-w-0 items-start gap-3">
                <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
                  <DynamicIcon name={service.icon_name} className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-white">
                      {service.name}
                    </h3>
                    {service.is_featured ? (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                        <Star className="h-2.5 w-2.5" /> Featured
                      </span>
                    ) : null}
                    <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300">
                      {service.category}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-3 text-xs text-slate-400">
                    <span className="text-emerald-400">
                      {service.price_text}
                    </span>
                    <span>• {service.turnaround_time}</span>
                    <span>• {service.required_documents.length} docs</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={idx === 0 || search !== ''}
                  onClick={() => handleMove(idx, -1)}
                  className="rounded-lg border border-slate-800 p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === filtered.length - 1 || search !== ''}
                  onClick={() => handleMove(idx, 1)}
                  className="rounded-lg border border-slate-800 p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-30"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleActive(service)}
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold ${
                    service.is_active
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {service.is_active ? 'Active' : 'Hidden'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditing({ ...service })}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-slate-800"
                >
                  <Pencil className="h-3 w-3" />
                  Edit
                </button>
                <ConfirmDeleteButton
                  onConfirm={() => handleDelete(service.id)}
                  disabled={service.id.startsWith('fallback-')}
                />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

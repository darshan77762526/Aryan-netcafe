'use client';

import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  Save,
  Sparkles,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ConfirmDeleteButton } from '@/components/admin/shared/ConfirmDeleteButton';
import {
  AVAILABLE_ICON_NAMES,
  DynamicIcon,
} from '@/components/common/DynamicIcon';
import { triggerLandingPageRevalidation } from '@/lib/revalidate';
import { saveSiteSettings } from '@/lib/supabase/mutations';
import type { FeatureCardItem, SiteSettingsRow } from '@/types/database';

interface FeaturesManagerProps {
  settings: SiteSettingsRow;
  supabaseConfigured: boolean;
  onSaved: (updated: SiteSettingsRow) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
  onDirtyChange?: (dirty: boolean) => void;
  onRegisterSaveHandler?: (handler: (() => Promise<void>) | null) => void;
}

const PRESET_ROUTES = ['/print', '/drop', '/tools', '/apply', '/track'];

export function FeaturesManager({
  settings,
  supabaseConfigured,
  onSaved,
  onNotify,
  onDirtyChange,
  onRegisterSaveHandler,
}: FeaturesManagerProps) {
  const [cards, setCards] = useState<FeatureCardItem[]>(settings.feature_cards);
  const [saving, setSaving] = useState(false);

  const markDirty = () => onDirtyChange?.(true);

  const updateCard = (index: number, patch: Partial<FeatureCardItem>) => {
    setCards((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item))
    );
    markDirty();
  };

  const moveCard = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= cards.length) return;
    const copy = [...cards];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    setCards(copy);
    markDirty();
  };

  const addCard = () => {
    setCards((prev) => [
      ...prev,
      {
        id: `feature-${Date.now()}`,
        title: 'New Smart Feature',
        description: 'Describe how this automated desk workflow helps visitors.',
        route: '/tools',
        icon_name: 'Sparkles',
        badge_text: 'New',
        enabled: true,
      },
    ]);
    markDirty();
  };

  const removeCard = (index: number) => {
    setCards((prev) => prev.filter((_, idx) => idx !== index));
    markDirty();
  };

  const handleSave = async () => {
    if (!supabaseConfigured) {
      onNotify('error', 'Configure Supabase in .env.local before saving.');
      return;
    }
    setSaving(true);
    try {
      const updated = await saveSiteSettings(
        {
          ...settings,
          feature_cards: cards,
        },
        { previousSettings: settings }
      );
      await triggerLandingPageRevalidation();
      onSaved(updated);
      onDirtyChange?.(false);
      onNotify('success', 'Smart Features updated and published to /.');
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Failed to save smart features.'
      );
    } finally {
      setSaving(false);
    }
  };

  const saveRef = useRef<() => Promise<void>>(async () => {});
  useEffect(() => {
    saveRef.current = handleSave;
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
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-400">
            <Sparkles className="h-3.5 w-3.5" />
            Smart Features Manager
          </div>
          <h2 className="mt-1 text-lg font-bold text-white">
            Automation Feature Cards (<code>/print</code>, <code>/drop</code>,{' '}
            <code>/tools</code>, <code>/apply</code>, <code>/track</code>)
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={addCard}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Feature Card
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || !supabaseConfigured}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            Save &amp; Publish
          </button>
        </div>
      </div>

      <div className="mt-5 space-y-4">
        {cards.map((card, idx) => (
          <div
            key={card.id || idx}
            className={`rounded-xl border p-4 transition ${
              card.enabled
                ? 'border-slate-800 bg-slate-950/70'
                : 'border-slate-800/60 bg-slate-950/30 opacity-65'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-300">
                  <DynamicIcon name={card.icon_name} className="h-4 w-4" />
                </div>
                <div>
                  <span className="text-sm font-bold text-white">
                    {card.title || 'Untitled Feature'}
                  </span>
                  <div className="text-[11px] text-slate-400">
                    Route: <code>{card.route}</code>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveCard(idx, -1)}
                  className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:bg-slate-800 disabled:opacity-30"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === cards.length - 1}
                  onClick={() => moveCard(idx, 1)}
                  className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:bg-slate-800 disabled:opacity-30"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => updateCard(idx, { enabled: !card.enabled })}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                    card.enabled
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {card.enabled ? (
                    <>
                      <Eye className="h-3.5 w-3.5" /> Visible
                    </>
                  ) : (
                    <>
                      <EyeOff className="h-3.5 w-3.5" /> Hidden
                    </>
                  )}
                </button>
                <ConfirmDeleteButton onConfirm={() => removeCard(idx)} />
              </div>
            </div>

            <div className="mt-4 grid gap-3 md:grid-cols-4">
              <div className="md:col-span-2">
                <label className="mb-1 block text-[11px] font-medium text-slate-400">
                  Card Title
                </label>
                <input
                  type="text"
                  value={card.title}
                  onChange={(e) => updateCard(idx, { title: e.target.value })}
                  className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-400">
                  Badge Text
                </label>
                <input
                  type="text"
                  value={card.badge_text}
                  onChange={(e) =>
                    updateCard(idx, { badge_text: e.target.value })
                  }
                  placeholder="Zero Wait / Instant"
                  className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-400">
                  Icon
                </label>
                <select
                  value={card.icon_name}
                  onChange={(e) =>
                    updateCard(idx, { icon_name: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
                >
                  {AVAILABLE_ICON_NAMES.map((icon) => (
                    <option key={icon} value={icon}>
                      {icon}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-400">
                  Target Route
                </label>
                <input
                  type="text"
                  list={`route-presets-${idx}`}
                  value={card.route}
                  onChange={(e) => updateCard(idx, { route: e.target.value })}
                  className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
                />
                <datalist id={`route-presets-${idx}`}>
                  {PRESET_ROUTES.map((r) => (
                    <option key={r} value={r} />
                  ))}
                </datalist>
              </div>

              <div className="md:col-span-3">
                <label className="mb-1 block text-[11px] font-medium text-slate-400">
                  Description
                </label>
                <input
                  type="text"
                  value={card.description}
                  onChange={(e) =>
                    updateCard(idx, { description: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

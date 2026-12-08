'use client';

import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Loader2,
  Radio,
  Save,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { triggerLandingPageRevalidation } from '@/lib/revalidate';
import { saveSiteSettings } from '@/lib/supabase/mutations';
import type {
  LiveStatusState,
  SectionConfigItem,
  SectionId,
  SiteSettingsRow,
  TranslationsConfig,
} from '@/types/database';

interface QuickControlsLayoutEditorProps {
  settings: SiteSettingsRow;
  supabaseConfigured: boolean;
  onSaved: (updated: SiteSettingsRow) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
  onDirtyChange?: (dirty: boolean) => void;
  onRegisterSaveHandler?: (handler: (() => Promise<void>) | null) => void;
}

const STATUS_OPTIONS: Array<{
  value: LiveStatusState;
  label: string;
  desc: string;
  activeClass: string;
}> = [
  {
    value: 'open',
    label: 'Open Now',
    desc: 'Green pulsing dot — accepting walk-ins & online jobs',
    activeClass: 'border-emerald-500 bg-emerald-500/15 text-emerald-300',
  },
  {
    value: 'busy',
    label: 'Busy Counter',
    desc: 'Amber dot — high crowd, expect slight wait time',
    activeClass: 'border-amber-500 bg-amber-500/15 text-amber-300',
  },
  {
    value: 'closed',
    label: 'Closed',
    desc: 'Red dot — online requests queued for next opening',
    activeClass: 'border-rose-500 bg-rose-500/15 text-rose-300',
  },
];

export function QuickControlsLayoutEditor({
  settings,
  supabaseConfigured,
  onSaved,
  onNotify,
  onDirtyChange,
  onRegisterSaveHandler,
}: QuickControlsLayoutEditorProps) {
  const [liveStatus, setLiveStatus] = useState(settings.live_status);
  const [sections, setSections] = useState<SectionConfigItem[]>(() =>
    [...settings.section_config].sort((a, b) => a.sort_order - b.sort_order)
  );
  const [translations, setTranslations] = useState<TranslationsConfig>(
    settings.translations
  );
  const [saving, setSaving] = useState(false);

  const markDirty = () => onDirtyChange?.(true);

  const moveSection = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= sections.length) return;
    const copy = [...sections];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    const normalized = copy.map((item, idx) => ({
      ...item,
      sort_order: idx + 1,
    }));
    setSections(normalized);
    markDirty();
  };

  const toggleSection = (id: SectionId) => {
    const enabledCount = sections.filter((s) => s.enabled).length;
    const target = sections.find((s) => s.id === id);
    if (target?.enabled && enabledCount <= 1) {
      onNotify(
        'error',
        'Keep at least 1 section enabled so your landing page is never empty.'
      );
      return;
    }

    setSections((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, enabled: !item.enabled } : item
      )
    );
    markDirty();
  };

  const updateSectionField = (
    id: SectionId,
    field: 'heading' | 'subheading',
    value: string
  ) => {
    setSections((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, [field]: value } : item
      )
    );
    markDirty();
  };

  const updateSectionTranslation = (
    lang: 'hi' | 'mr',
    id: SectionId,
    field: 'heading' | 'subheading',
    value: string
  ) => {
    setTranslations((prev) => ({
      ...prev,
      [lang]: {
        ...prev[lang],
        sections: {
          ...prev[lang]?.sections,
          [id]: {
            ...prev[lang]?.sections?.[id],
            [field]: value,
          },
        },
      },
    }));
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
          live_status: liveStatus,
          section_config: sections.map((item, idx) => ({
            ...item,
            sort_order: idx + 1,
          })),
          translations,
        },
        { previousSettings: settings }
      );
      await triggerLandingPageRevalidation();
      onSaved(updated);
      onDirtyChange?.(false);
      onNotify(
        'success',
        'Live status & section layout saved and published to /.'
      );
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Failed to save layout controls.'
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

  const activeNavLinks = sections.filter((s) => s.enabled);

  return (
    <div className="space-y-6">
      {/* Live Counter Switcher */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-400">
              <Radio className="h-3.5 w-3.5" />
              Real-Time Shop Banner
            </div>
            <h2 className="mt-1 text-lg font-bold text-white">
              Live Open / Busy / Closed Switcher
            </h2>
          </div>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || !supabaseConfigured}
            className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-sky-500 disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            Save &amp; Publish
          </button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {STATUS_OPTIONS.map((opt) => {
            const active = liveStatus.status === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  setLiveStatus((prev) => ({ ...prev, status: opt.value }));
                  markDirty();
                }}
                className={`rounded-xl border p-4 text-left transition ${
                  active
                    ? opt.activeClass
                    : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="text-sm font-bold">{opt.label}</div>
                <div className="mt-1 text-xs opacity-80">{opt.desc}</div>
              </button>
            );
          })}
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              Wait Time &amp; Systems Text
            </label>
            <input
              type="text"
              value={liveStatus.wait_time_text}
              onChange={(e) => {
                setLiveStatus((prev) => ({
                  ...prev,
                  wait_time_text: e.target.value,
                }));
                markDirty();
              }}
              placeholder="e.g. ~5 mins wait • 8 Systems Available"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              Top Announcement Ticker Notice
            </label>
            <input
              type="text"
              value={liveStatus.custom_banner_notice}
              onChange={(e) => {
                setLiveStatus((prev) => ({
                  ...prev,
                  custom_banner_notice: e.target.value,
                }));
                markDirty();
              }}
              placeholder="e.g. SSC CGL Form Filling Open Today till 9:30 PM"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-sky-500 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Section Manager */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white">
              Section Order &amp; Visibility Manager
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Reorder sections with Up/Down arrows or toggle visibility. Hidden
              sections automatically disappear from both <code>/</code> and the
              top navbar.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-[11px] text-slate-400">
            <span className="font-semibold text-slate-300">Navbar preview:</span>
            {activeNavLinks.map((s) => (
              <span
                key={s.id}
                className="rounded-md bg-sky-500/15 px-2 py-0.5 font-medium text-sky-300"
              >
                #{s.id}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-5 space-y-3">
          {sections.map((section, idx) => (
            <div
              key={section.id}
              className={`rounded-xl border p-4 transition ${
                section.enabled
                  ? 'border-slate-800 bg-slate-950/70'
                  : 'border-slate-800/60 bg-slate-950/30 opacity-65'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-slate-800 text-xs font-bold text-slate-300">
                    {idx + 1}
                  </span>
                  <code className="rounded bg-slate-800/80 px-2 py-0.5 text-xs font-semibold text-sky-300">
                    #{section.id}
                  </code>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveSection(idx, -1)}
                    aria-label={`Move ${section.id} up`}
                    className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:bg-slate-800 disabled:opacity-30"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === sections.length - 1}
                    onClick={() => moveSection(idx, 1)}
                    aria-label={`Move ${section.id} down`}
                    className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:bg-slate-800 disabled:opacity-30"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleSection(section.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      section.enabled
                        ? 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                        : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                    }`}
                  >
                    {section.enabled ? (
                      <>
                        <Eye className="h-3.5 w-3.5" /> ON
                      </>
                    ) : (
                      <>
                        <EyeOff className="h-3.5 w-3.5" /> OFF
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="mt-3 grid gap-3 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-400">
                    English Heading
                  </label>
                  <input
                    type="text"
                    value={section.heading}
                    onChange={(e) =>
                      updateSectionField(section.id, 'heading', e.target.value)
                    }
                    className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-400">
                    English Subheading
                  </label>
                  <input
                    type="text"
                    value={section.subheading}
                    onChange={(e) =>
                      updateSectionField(
                        section.id,
                        'subheading',
                        e.target.value
                      )
                    }
                    className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <details className="mt-2.5 text-xs text-slate-400">
                <summary className="cursor-pointer font-medium text-slate-400 hover:text-slate-200">
                  Hindi &amp; Marathi Heading Overrides (optional)
                </summary>
                <div className="mt-2.5 grid gap-3 md:grid-cols-2">
                  <input
                    type="text"
                    placeholder="Hindi Heading (हिन्दी)"
                    value={translations.hi?.sections?.[section.id]?.heading ?? ''}
                    onChange={(e) =>
                      updateSectionTranslation(
                        'hi',
                        section.id,
                        'heading',
                        e.target.value
                      )
                    }
                    className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                  />
                  <input
                    type="text"
                    placeholder="Marathi Heading (मराठी)"
                    value={translations.mr?.sections?.[section.id]?.heading ?? ''}
                    onChange={(e) =>
                      updateSectionTranslation(
                        'mr',
                        section.id,
                        'heading',
                        e.target.value
                      )
                    }
                    className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </details>
            </div>
          ))}
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || !supabaseConfigured}
            className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-sky-500 disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Save Section Order &amp; Status
          </button>
        </div>
      </section>
    </div>
  );
}

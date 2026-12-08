'use client';

import { Clock, Copy, Loader2, MapPin, Save } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { triggerLandingPageRevalidation } from '@/lib/revalidate';
import { saveSiteSettings } from '@/lib/supabase/mutations';
import { normalizeGoogleMapsEmbedUrl } from '@/lib/utils/maps';
import type { ContactInfoConfig, SiteSettingsRow } from '@/types/database';

interface ContactTimingsEditorProps {
  settings: SiteSettingsRow;
  supabaseConfigured: boolean;
  onSaved: (updated: SiteSettingsRow) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
  onDirtyChange?: (dirty: boolean) => void;
  onRegisterSaveHandler?: (handler: (() => Promise<void>) | null) => void;
}

export function ContactTimingsEditor({
  settings,
  supabaseConfigured,
  onSaved,
  onNotify,
  onDirtyChange,
  onRegisterSaveHandler,
}: ContactTimingsEditorProps) {
  const [contact, setContact] = useState<ContactInfoConfig>(
    settings.contact_info
  );
  const [saving, setSaving] = useState(false);

  const markDirty = () => onDirtyChange?.(true);

  const handleNormalizeEmbed = () => {
    const normalized = normalizeGoogleMapsEmbedUrl(
      contact.google_maps_embed_url
    );
    setContact((prev) => ({ ...prev, google_maps_embed_url: normalized }));
    markDirty();
  };

  const applyMondayHoursToWeekdays = () => {
    const monday = contact.timings[0];
    if (!monday) return;
    setContact((prev) => ({
      ...prev,
      timings: prev.timings.map((slot, idx) =>
        idx >= 1 && idx <= 5
          ? { ...slot, hours: monday.hours, is_closed: monday.is_closed }
          : slot
      ),
    }));
    markDirty();
  };

  const handleSave = async () => {
    if (!supabaseConfigured) {
      onNotify('error', 'Configure Supabase in .env.local before saving.');
      return;
    }

    const cleanEmbed = normalizeGoogleMapsEmbedUrl(
      contact.google_maps_embed_url
    );

    setSaving(true);
    try {
      const updated = await saveSiteSettings(
        {
          ...settings,
          contact_info: {
            ...contact,
            google_maps_embed_url: cleanEmbed,
          },
        },
        { previousSettings: settings }
      );
      setContact(updated.contact_info);
      await triggerLandingPageRevalidation();
      onSaved(updated);
      onDirtyChange?.(false);
      onNotify('success', 'Contact info, map & timings published live.');
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Failed to save contact settings.'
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
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-400">
              <MapPin className="h-3.5 w-3.5" />
              Location, Map &amp; Footer
            </div>
            <h2 className="mt-1 text-lg font-bold text-white">
              Shop Address, Google Maps Embed &amp; Social Links
            </h2>
          </div>
          <button
            type="button"
            disabled={saving || !supabaseConfigured}
            onClick={handleSave}
            className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            Save &amp; Publish
          </button>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <div className="md:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              Full Shop Address
            </label>
            <textarea
              rows={2}
              value={contact.address}
              onChange={(e) => {
                setContact((prev) => ({ ...prev, address: e.target.value }));
                markDirty();
              }}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              Google Maps Directions Link
            </label>
            <input
              type="url"
              value={contact.google_maps_link}
              onChange={(e) => {
                setContact((prev) => ({
                  ...prev,
                  google_maps_link: e.target.value,
                }));
                markDirty();
              }}
              placeholder="https://maps.google.com/?q=..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-300">
                Google Maps Embed URL (or paste &lt;iframe&gt;)
              </label>
              <button
                type="button"
                onClick={handleNormalizeEmbed}
                className="text-[11px] font-semibold text-sky-400 hover:underline"
              >
                Auto-Convert URL
              </button>
            </div>
            <input
              type="text"
              value={contact.google_maps_embed_url}
              onChange={(e) => {
                setContact((prev) => ({
                  ...prev,
                  google_maps_embed_url: e.target.value,
                }));
                markDirty();
              }}
              placeholder="https://www.google.com/maps?q=...&output=embed"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
            />
          </div>

          {contact.google_maps_embed_url ? (
            <div className="overflow-hidden rounded-xl border border-slate-800 md:col-span-2">
              <iframe
                src={normalizeGoogleMapsEmbedUrl(contact.google_maps_embed_url)}
                title="Live map embed preview"
                loading="lazy"
                className="h-44 w-full border-0"
              />
            </div>
          ) : null}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              Instagram URL
            </label>
            <input
              type="url"
              value={contact.social_links.instagram ?? ''}
              onChange={(e) => {
                setContact((prev) => ({
                  ...prev,
                  social_links: {
                    ...prev.social_links,
                    instagram: e.target.value,
                  },
                }));
                markDirty();
              }}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              Telegram / Channel URL
            </label>
            <input
              type="url"
              value={contact.social_links.telegram ?? ''}
              onChange={(e) => {
                setContact((prev) => ({
                  ...prev,
                  social_links: {
                    ...prev.social_links,
                    telegram: e.target.value,
                  },
                }));
                markDirty();
              }}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              Facebook URL
            </label>
            <input
              type="url"
              value={contact.social_links.facebook ?? ''}
              onChange={(e) => {
                setContact((prev) => ({
                  ...prev,
                  social_links: {
                    ...prev.social_links,
                    facebook: e.target.value,
                  },
                }));
                markDirty();
              }}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              YouTube URL
            </label>
            <input
              type="url"
              value={contact.social_links.youtube ?? ''}
              onChange={(e) => {
                setContact((prev) => ({
                  ...prev,
                  social_links: {
                    ...prev.social_links,
                    youtube: e.target.value,
                  },
                }));
                markDirty();
              }}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
            />
          </div>

          <div className="md:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              Footer Text
            </label>
            <input
              type="text"
              value={contact.footer_text}
              onChange={(e) => {
                setContact((prev) => ({ ...prev, footer_text: e.target.value }));
                markDirty();
              }}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white"
            />
          </div>
        </div>
      </section>

      {/* Mon-Sun Daily Opening Hours */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-sky-400" />
            <h2 className="text-base font-bold text-white">
              Daily Opening Hours (Mon – Sun)
            </h2>
          </div>

          <button
            type="button"
            onClick={applyMondayHoursToWeekdays}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            <Copy className="h-3.5 w-3.5 text-sky-400" />
            Copy Monday Hours to Tue–Sat
          </button>
        </div>

        <div className="mt-4 space-y-2.5">
          {contact.timings.map((slot, idx) => (
            <div
              key={slot.day}
              className="grid grid-cols-1 items-center gap-2.5 rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-3 sm:grid-cols-[7rem_1fr_auto] sm:py-2.5"
            >
              <span className="text-xs font-bold text-white">
                {slot.day}
              </span>
              <input
                type="text"
                disabled={slot.is_closed}
                value={slot.hours}
                onChange={(e) => {
                  setContact((prev) => ({
                    ...prev,
                    timings: prev.timings.map((t, i) =>
                      i === idx ? { ...t, hours: e.target.value } : t
                    ),
                  }));
                  markDirty();
                }}
                className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white disabled:opacity-40 sm:py-1.5"
              />
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-300">
                <input
                  type="checkbox"
                  checked={slot.is_closed}
                  onChange={(e) => {
                    setContact((prev) => ({
                      ...prev,
                      timings: prev.timings.map((t, i) =>
                        i === idx ? { ...t, is_closed: e.target.checked } : t
                      ),
                    }));
                    markDirty();
                  }}
                  className="h-4 w-4 rounded accent-rose-500"
                />
                Closed
              </label>
            </div>
          ))}
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            disabled={saving || !supabaseConfigured}
            onClick={handleSave}
            className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Save Contact &amp; Timings
          </button>
        </div>
      </section>
    </div>
  );
}

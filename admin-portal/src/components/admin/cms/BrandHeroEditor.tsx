'use client';

import {
  AlertTriangle,
  ExternalLink,
  Loader2,
  Palette,
  Save,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { AssetUploadField } from '@/components/admin/shared/AssetUploadField';
import { triggerLandingPageRevalidation } from '@/lib/revalidate';
import { saveSiteSettings } from '@/lib/supabase/mutations';
import {
  buildWhatsAppUrl,
  isValidUpiId,
  isValidWhatsAppNumber,
} from '@/lib/utils/whatsapp';
import type { SiteSettingsRow, ThemeMode } from '@/types/database';

interface BrandHeroEditorProps {
  settings: SiteSettingsRow;
  supabaseConfigured: boolean;
  onSaved: (updated: SiteSettingsRow) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
  onDirtyChange?: (dirty: boolean) => void;
  onRegisterSaveHandler?: (handler: (() => Promise<void>) | null) => void;
}

export function BrandHeroEditor({
  settings,
  supabaseConfigured,
  onSaved,
  onNotify,
  onDirtyChange,
  onRegisterSaveHandler,
}: BrandHeroEditorProps) {
  const [branding, setBranding] = useState(settings.branding);
  const [hero, setHero] = useState(settings.hero);
  const [translations, setTranslations] = useState(settings.translations);
  const [saving, setSaving] = useState(false);

  const waValid = isValidWhatsAppNumber(branding.whatsapp_number);
  const upiValid = isValidUpiId(branding.upi_id);

  const handleSave = async () => {
    if (!supabaseConfigured) {
      onNotify('error', 'Configure Supabase in .env.local before saving.');
      return;
    }
    if (!branding.shop_name.trim()) {
      onNotify('error', 'Shop Name cannot be empty.');
      return;
    }
    if (branding.whatsapp_number.trim() && !waValid) {
      onNotify(
        'error',
        'Please enter a valid 10-digit or country-coded WhatsApp number (e.g. 919876543210).'
      );
      return;
    }
    if (!upiValid) {
      onNotify(
        'error',
        'UPI ID format looks invalid (expected format like shopname@okicici).'
      );
      return;
    }

    setSaving(true);
    try {
      const updated = await saveSiteSettings(
        {
          ...settings,
          branding,
          hero,
          translations,
        },
        { previousSettings: settings }
      );
      await triggerLandingPageRevalidation();
      onSaved(updated);
      onDirtyChange?.(false);
      onNotify('success', 'Branding & Hero saved and published live.');
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Failed to save branding.'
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

  const markDirty = () => onDirtyChange?.(true);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-400">
              <Palette className="h-3.5 w-3.5" />
              Shop Identity &amp; Payments
            </div>
            <h2 className="mt-1 text-lg font-bold text-white">
              Brand, Logo, WhatsApp &amp; UPI Settings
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

        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <AssetUploadField
            label="Shop Logo"
            folder="branding"
            value={branding.logo_url}
            onChange={(url) => {
              setBranding((prev) => ({ ...prev, logo_url: url }));
              markDirty();
            }}
            fallbackSrc="/images/defaults/logo.svg"
            maxDimension={512}
            helperText="Square PNG/SVG/WebP recommended. Old logo auto-deletes when saved."
            disabled={!supabaseConfigured}
          />

          <AssetUploadField
            label="Hero Showcase Image"
            folder="branding"
            value={hero.hero_image_url}
            onChange={(url) => {
              setHero((prev) => ({ ...prev, hero_image_url: url }));
              markDirty();
            }}
            fallbackSrc="/images/defaults/hero-cafe.svg"
            maxDimension={1600}
            helperText="4:3 landscape image recommended. Compressed automatically before upload."
            disabled={!supabaseConfigured}
          />
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              Shop Name
            </label>
            <input
              type="text"
              value={branding.shop_name}
              onChange={(e) => {
                setBranding((prev) => ({ ...prev, shop_name: e.target.value }));
                markDirty();
              }}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              Default Theme Mode
            </label>
            <select
              value={branding.default_theme}
              onChange={(e) => {
                setBranding((prev) => ({
                  ...prev,
                  default_theme: e.target.value as ThemeMode,
                }));
                markDirty();
              }}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-sky-500 focus:outline-none"
            >
              <option value="light">Light Mode Default</option>
              <option value="dark">Dark Mode Default</option>
              <option value="system">Follow Visitor Device Theme</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              Shop Tagline
            </label>
            <input
              type="text"
              value={branding.tagline}
              onChange={(e) => {
                setBranding((prev) => ({ ...prev, tagline: e.target.value }));
                markDirty();
              }}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-300">
                WhatsApp Number
              </label>
              {waValid ? (
                <a
                  href={buildWhatsAppUrl(
                    branding.whatsapp_number,
                    'Test message from Admin'
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400 hover:underline"
                >
                  Test wa.me <ExternalLink className="h-3 w-3" />
                </a>
              ) : null}
            </div>
            <input
              type="text"
              value={branding.whatsapp_number}
              onChange={(e) => {
                setBranding((prev) => ({
                  ...prev,
                  whatsapp_number: e.target.value,
                }));
                markDirty();
              }}
              placeholder="919876543210"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-sky-500 focus:outline-none"
            />
            {branding.whatsapp_number && !waValid ? (
              <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-amber-400">
                <AlertTriangle className="h-3 w-3" /> Include 10 digits or country
                code (e.g. 919876543210).
              </p>
            ) : null}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              UPI ID (for Instant Counter Billing)
            </label>
            <input
              type="text"
              value={branding.upi_id}
              onChange={(e) => {
                setBranding((prev) => ({ ...prev, upi_id: e.target.value }));
                markDirty();
              }}
              placeholder="yourshop@okicici"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-sky-500 focus:outline-none"
            />
            {!upiValid ? (
              <p className="mt-1 text-[11px] text-rose-400">
                Invalid UPI ID format (must contain @bankhandle).
              </p>
            ) : null}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              Public Phone
            </label>
            <input
              type="text"
              value={branding.phone}
              onChange={(e) => {
                setBranding((prev) => ({ ...prev, phone: e.target.value }));
                markDirty();
              }}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              Support Email
            </label>
            <input
              type="email"
              value={branding.email}
              onChange={(e) => {
                setBranding((prev) => ({ ...prev, email: e.target.value }));
                markDirty();
              }}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-sky-500 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Hero Copy & CTAs */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
        <h2 className="text-lg font-bold text-white">Hero Banner Copy &amp; CTAs</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="md:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              Top Badge Text
            </label>
            <input
              type="text"
              value={hero.badge_text}
              onChange={(e) => {
                setHero((prev) => ({ ...prev, badge_text: e.target.value }));
                markDirty();
              }}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              Hero Headline
            </label>
            <input
              type="text"
              value={hero.headline}
              onChange={(e) => {
                setHero((prev) => ({ ...prev, headline: e.target.value }));
                markDirty();
              }}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              Hero Subheadline
            </label>
            <textarea
              rows={3}
              value={hero.subheadline}
              onChange={(e) => {
                setHero((prev) => ({ ...prev, subheadline: e.target.value }));
                markDirty();
              }}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              Primary CTA Text
            </label>
            <input
              type="text"
              value={hero.primary_cta_text}
              onChange={(e) => {
                setHero((prev) => ({
                  ...prev,
                  primary_cta_text: e.target.value,
                }));
                markDirty();
              }}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              Primary CTA Link
            </label>
            <input
              type="text"
              value={hero.primary_cta_link}
              onChange={(e) => {
                setHero((prev) => ({
                  ...prev,
                  primary_cta_link: e.target.value,
                }));
                markDirty();
              }}
              placeholder="#services or /print"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              Secondary CTA Text
            </label>
            <input
              type="text"
              value={hero.secondary_cta_text}
              onChange={(e) => {
                setHero((prev) => ({
                  ...prev,
                  secondary_cta_text: e.target.value,
                }));
                markDirty();
              }}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              Secondary CTA Link
            </label>
            <input
              type="text"
              value={hero.secondary_cta_link}
              onChange={(e) => {
                setHero((prev) => ({
                  ...prev,
                  secondary_cta_link: e.target.value,
                }));
                markDirty();
              }}
              placeholder="#contact or /apply"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-sky-500 focus:outline-none"
            />
          </div>
        </div>

        <details className="mt-5 rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-xs text-slate-300">
          <summary className="cursor-pointer font-semibold text-sky-300">
            Hindi &amp; Marathi Brand/Hero Overrides (optional)
          </summary>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <input
              type="text"
              placeholder="Hindi Shop Name"
              value={translations.hi?.shop_name ?? ''}
              onChange={(e) => {
                setTranslations((prev) => ({
                  ...prev,
                  hi: { ...prev.hi, shop_name: e.target.value },
                }));
                markDirty();
              }}
              className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              placeholder="Marathi Shop Name"
              value={translations.mr?.shop_name ?? ''}
              onChange={(e) => {
                setTranslations((prev) => ({
                  ...prev,
                  mr: { ...prev.mr, shop_name: e.target.value },
                }));
                markDirty();
              }}
              className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              placeholder="Hindi Hero Headline"
              value={translations.hi?.hero_headline ?? ''}
              onChange={(e) => {
                setTranslations((prev) => ({
                  ...prev,
                  hi: { ...prev.hi, hero_headline: e.target.value },
                }));
                markDirty();
              }}
              className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              placeholder="Marathi Hero Headline"
              value={translations.mr?.hero_headline ?? ''}
              onChange={(e) => {
                setTranslations((prev) => ({
                  ...prev,
                  mr: { ...prev.mr, hero_headline: e.target.value },
                }));
                markDirty();
              }}
              className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white"
            />
          </div>
        </details>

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
            Save Brand &amp; Hero
          </button>
        </div>
      </section>
    </div>
  );
}

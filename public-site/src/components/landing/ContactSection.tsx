'use client';

import {
  Check,
  Clock,
  Copy,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  QrCode,
  Send,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useIsHydrated } from '@/hooks/useClientPrefs';
import type { UiDictionary } from '@/lib/i18n/landingTranslations';
import { buildWhatsAppUrl } from '@/lib/utils/whatsapp';
import type {
  BrandingConfig,
  ContactInfoConfig,
  ServiceRow,
} from '@/types/database';

interface ContactSectionProps {
  heading: string;
  subheading: string;
  contactInfo: ContactInfoConfig;
  branding: BrandingConfig;
  services: ServiceRow[];
  footerText: string;
  shopName: string;
  dict: UiDictionary;
}

const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export function ContactSection({
  heading,
  subheading,
  contactInfo,
  branding,
  services,
  footerText,
  shopName,
  dict,
}: ContactSectionProps) {
  const hydrated = useIsHydrated();
  const todayName = hydrated ? (WEEKDAY_NAMES[new Date().getDay()] ?? null) : null;
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [visitorName, setVisitorName] = useState('');
  const [selectedService, setSelectedService] = useState(
    services[0]?.name || 'General Inquiry'
  );
  const [notes, setNotes] = useState('');

  const handleCopyUpi = async () => {
    if (!branding.upi_id) return;
    try {
      await navigator.clipboard.writeText(branding.upi_id);
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      // Clipboard fallback ignored cleanly
    }
  };

  const handleWhatsappSubmit = (e: FormEvent) => {
    e.preventDefault();
    const messageLines = [
      `Hello *${shopName}*!`,
      visitorName.trim() ? `Name: ${visitorName.trim()}` : null,
      `Service: ${selectedService}`,
      notes.trim() ? `Details: ${notes.trim()}` : null,
    ].filter(Boolean);

    const url = buildWhatsAppUrl(
      branding.whatsapp_number,
      messageLines.join('\n')
    );
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const upiPayUri = branding.upi_id
    ? `upi://pay?pa=${encodeURIComponent(branding.upi_id)}&pn=${encodeURIComponent(shopName)}&cu=INR`
    : '';

  const socialEntries = Object.entries(contactInfo.social_links ?? {}).filter(
    ([, url]) => Boolean(url && url.trim())
  );

  return (
    <section
      id="contact"
      className="scroll-mt-20 bg-slate-50 pt-14 dark:bg-slate-900/40"
    >
      <div className="mx-auto max-w-7xl px-4 pb-14 sm:px-6">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            {dict.navLabels.contact}
          </div>
          <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            {heading}
          </h2>
          {subheading ? (
            <p className="mt-2 text-sm text-slate-600 sm:text-base dark:text-slate-400">
              {subheading}
            </p>
          ) : null}
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-12">
          {/* Address, Timings, Map */}
          <div className="space-y-6 lg:col-span-7">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {shopName}
                  </h3>
                  <p className="mt-1.5 max-w-xl text-sm text-slate-600 dark:text-slate-300">
                    {contactInfo.address}
                  </p>
                </div>
                {contactInfo.google_maps_link ? (
                  <a
                    href={contactInfo.google_maps_link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-sky-500"
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    {dict.actions.openMaps}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ) : null}
              </div>

              <div className="mt-5 flex flex-wrap gap-4 border-t border-slate-100 pt-4 text-sm dark:border-slate-800">
                {branding.phone ? (
                  <a
                    href={`tel:${branding.phone.replace(/\s+/g, '')}`}
                    className="inline-flex items-center gap-1.5 font-medium text-slate-700 hover:text-sky-600 dark:text-slate-200"
                  >
                    <Phone className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                    {branding.phone}
                  </a>
                ) : null}
                {branding.email ? (
                  <a
                    href={`mailto:${branding.email}`}
                    className="inline-flex items-center gap-1.5 font-medium text-slate-700 hover:text-sky-600 dark:text-slate-200"
                  >
                    <Mail className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                    {branding.email}
                  </a>
                ) : null}
              </div>

              {contactInfo.google_maps_embed_url ? (
                <div className="mt-5 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
                  <iframe
                    src={contactInfo.google_maps_embed_url}
                    title={`${shopName} location map`}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    className="h-56 w-full border-0"
                  />
                </div>
              ) : null}
            </div>

            {/* Mon - Sun Timings */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <Clock className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                {dict.timingsTitle}
              </div>
              <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
                {contactInfo.timings.map((slot) => {
                  const isToday =
                    todayName !== null &&
                    slot.day.toLowerCase() === todayName.toLowerCase();
                  return (
                    <div
                      key={slot.day}
                      className={`flex items-center justify-between py-2 text-sm ${
                        isToday
                          ? 'font-semibold text-sky-700 dark:text-sky-300'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        {slot.day}
                        {isToday ? (
                          <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold uppercase text-sky-800 dark:bg-sky-500/20 dark:text-sky-300">
                            {dict.actions.today}
                          </span>
                        ) : null}
                      </span>
                      <span
                        className={
                          slot.is_closed
                            ? 'font-medium text-rose-500'
                            : undefined
                        }
                      >
                        {slot.is_closed ? dict.actions.closedDay : slot.hours}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* WhatsApp Service Form & UPI Billing */}
          <div className="space-y-6 lg:col-span-5">
            <form
              onSubmit={handleWhatsappSubmit}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                <MessageCircle className="h-5 w-5 text-emerald-500" />
                {dict.contactForm.title}
              </div>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                {dict.contactForm.subtitle}
              </p>

              <div className="mt-4 space-y-3.5">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {dict.contactForm.nameLabel}
                  </label>
                  <input
                    type="text"
                    value={visitorName}
                    onChange={(e) => setVisitorName(e.target.value)}
                    placeholder={dict.contactForm.namePlaceholder}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {dict.contactForm.serviceLabel}
                  </label>
                  <select
                    value={selectedService}
                    onChange={(e) => setSelectedService(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
                  >
                    {services.map((s) => (
                      <option key={s.id} value={s.name}>
                        {s.name}
                      </option>
                    ))}
                    <option value="General Inquiry / Printing">
                      General Inquiry / Printing
                    </option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {dict.contactForm.notesLabel}
                  </label>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={dict.contactForm.notesPlaceholder}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>

                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-500"
                >
                  <Send className="h-4 w-4" />
                  {dict.actions.sendWhatsappInquiry}
                </button>
              </div>
            </form>

            {branding.upi_id ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <QrCode className="h-4 w-4 text-indigo-500" />
                  {dict.upiTitle}
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  {dict.upiSubtitle}
                </p>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950">
                  <code className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    {branding.upi_id}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopyUpi}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700"
                  >
                    {copiedUpi ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        {dict.actions.upiCopied}
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        {dict.actions.copyUpi}
                      </>
                    )}
                  </button>
                </div>

                {upiPayUri ? (
                  <a
                    href={upiPayUri}
                    className="mt-3 inline-flex w-full items-center justify-center rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300"
                  >
                    {dict.actions.payViaUpi}
                  </a>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:px-6 dark:text-slate-400">
          <p className="text-center sm:text-left">{footerText}</p>
          <div className="flex flex-wrap items-center gap-4">
            {socialEntries.map(([network, url]) => (
              <a
                key={network}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="capitalize font-medium transition hover:text-sky-600 dark:hover:text-sky-300"
              >
                {network}
              </a>
            ))}
          </div>
        </div>
      </footer>
    </section>
  );
}

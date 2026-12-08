'use client';

import {
  BellRing,
  CalendarClock,
  ExternalLink,
  MessageCircle,
  Search,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useIsHydrated } from '@/hooks/useClientPrefs';
import type { UiDictionary } from '@/lib/i18n/landingTranslations';
import { buildWhatsAppUrl } from '@/lib/utils/whatsapp';
import type { BrandingConfig, ExamAlertRow } from '@/types/database';

interface AlertsSectionProps {
  heading: string;
  subheading: string;
  alerts: ExamAlertRow[];
  branding: BrandingConfig;
  dict: UiDictionary;
}

function computeDaysRemaining(
  lastDate: string | null,
  todayEpochMs: number | null
): { label: string; tone: 'urgent' | 'upcoming' | 'closed' | 'rolling' } {
  if (!lastDate) {
    return { label: 'Ongoing / Rolling', tone: 'rolling' };
  }
  if (todayEpochMs === null) {
    return { label: lastDate, tone: 'upcoming' };
  }

  const parsed = new Date(`${lastDate}T23:59:59`);
  if (Number.isNaN(parsed.getTime())) {
    return { label: lastDate, tone: 'upcoming' };
  }

  const diffDays = Math.ceil((parsed.getTime() - todayEpochMs) / 86400000);
  if (diffDays < 0) {
    return { label: 'Deadline Passed', tone: 'closed' };
  }
  if (diffDays === 0) {
    return { label: 'Closes Today!', tone: 'urgent' };
  }
  if (diffDays <= 5) {
    return { label: `${diffDays}d left`, tone: 'urgent' };
  }
  return { label: `${diffDays}d left`, tone: 'upcoming' };
}

export function AlertsSection({
  heading,
  subheading,
  alerts,
  branding,
  dict,
}: AlertsSectionProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [query, setQuery] = useState('');
  const hydrated = useIsHydrated();
  // eslint-disable-next-line react-hooks/purity
  const todayEpochMs = hydrated ? Date.now() : null;

  const categories = useMemo(() => {
    const unique = Array.from(
      new Set(alerts.map((a) => a.category).filter(Boolean))
    );
    return ['ALL', ...unique];
  }, [alerts]);

  const filteredAlerts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return alerts.filter((alert) => {
      const catMatch =
        selectedCategory === 'ALL' || alert.category === selectedCategory;
      const textMatch =
        !q ||
        alert.title.toLowerCase().includes(q) ||
        alert.details.toLowerCase().includes(q) ||
        alert.category.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [alerts, selectedCategory, query]);

  return (
    <section
      id="alerts"
      className="scroll-mt-20 border-b border-slate-200 bg-white py-14 dark:border-slate-800/80 dark:bg-slate-950"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
              <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
              {dict.navLabels.alerts}
            </div>
            <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              {heading}
            </h2>
            {subheading ? (
              <p className="mt-2 max-w-2xl text-sm text-slate-600 sm:text-base dark:text-slate-400">
                {subheading}
              </p>
            ) : null}
          </div>

          <div className="relative w-full md:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={dict.actions.searchAlertsPlaceholder}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        {categories.length > 2 ? (
          <div className="mt-6 flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  selectedCategory === cat
                    ? 'bg-sky-600 text-white'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {cat === 'ALL' ? dict.actions.allCategories : cat}
              </button>
            ))}
          </div>
        ) : null}

        {filteredAlerts.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
            {dict.actions.noResults}
          </div>
        ) : (
          <div className="mt-7 grid gap-4 md:grid-cols-2">
            {filteredAlerts.map((alert) => {
              const countdown = computeDaysRemaining(
                alert.last_date,
                todayEpochMs
              );
              const badgeClasses = {
                urgent:
                  'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300',
                upcoming:
                  'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300',
                closed:
                  'border-slate-200 bg-slate-100 text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400',
                rolling:
                  'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300',
              }[countdown.tone];

              const waLink = buildWhatsAppUrl(
                branding.whatsapp_number,
                `Hi ${branding.shop_name}, I want help applying for: ${alert.title}`
              );

              return (
                <article
                  key={alert.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/60 p-5 transition hover:border-sky-300 dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-sky-500/40"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-md bg-sky-100 px-2.5 py-0.5 text-xs font-semibold text-sky-800 dark:bg-sky-500/15 dark:text-sky-300">
                        {alert.category}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badgeClasses}`}
                      >
                        <CalendarClock className="h-3 w-3" aria-hidden="true" />
                        {alert.last_date ? `${alert.last_date} • ` : ''}
                        {countdown.label}
                      </span>
                    </div>

                    <h3 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">
                      {alert.title}
                    </h3>
                    {alert.details ? (
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                        {alert.details}
                      </p>
                    ) : null}
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-2.5">
                    <a
                      href={waLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      {dict.actions.applyViaWhatsapp}
                    </a>
                    {alert.link_url ? (
                      <a
                        href={alert.link_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        {dict.actions.officialLink}
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

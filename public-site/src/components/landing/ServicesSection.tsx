'use client';

import {
  ArrowRight,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Clock,
  Layers,
  MessageCircle,
  Search,
  Square,
  Star,
} from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { DynamicIcon } from '@/components/common/DynamicIcon';
import type { UiDictionary } from '@/lib/i18n/landingTranslations';
import { buildWhatsAppUrl } from '@/lib/utils/whatsapp';
import type { BrandingConfig, ServiceRow } from '@/types/database';

interface ServicesSectionProps {
  heading: string;
  subheading: string;
  services: ServiceRow[];
  branding: BrandingConfig;
  dict: UiDictionary;
}

export function ServicesSection({
  heading,
  subheading,
  services,
  branding,
  dict,
}: ServicesSectionProps) {
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [query, setQuery] = useState('');
  const [expandedServiceId, setExpandedServiceId] = useState<string | null>(
    null
  );
  const [checkedDocs, setCheckedDocs] = useState<Record<string, boolean>>({});

  const categories = useMemo(() => {
    const unique = Array.from(
      new Set(services.map((s) => s.category).filter(Boolean))
    );
    return ['ALL', ...unique];
  }, [services]);

  const filteredServices = useMemo(() => {
    const q = query.trim().toLowerCase();
    return services.filter((service) => {
      const catOk =
        selectedCategory === 'ALL' || service.category === selectedCategory;
      const textOk =
        !q ||
        service.name.toLowerCase().includes(q) ||
        service.description.toLowerCase().includes(q) ||
        service.category.toLowerCase().includes(q) ||
        service.required_documents.some((doc) =>
          doc.toLowerCase().includes(q)
        );
      return catOk && textOk;
    });
  }, [services, selectedCategory, query]);

  const toggleDocCheck = (serviceId: string, docIndex: number) => {
    const key = `${serviceId}:${docIndex}`;
    setCheckedDocs((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <section
      id="services"
      className="scroll-mt-20 border-b border-slate-200 bg-slate-50 py-14 dark:border-slate-800/80 dark:bg-slate-900/40"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              {dict.navLabels.services}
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

          <div className="relative w-full md:w-80">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={dict.actions.searchServicesPlaceholder}
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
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
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {cat === 'ALL' ? dict.actions.allCategories : cat}
              </button>
            ))}
          </div>
        ) : null}

        {filteredServices.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
            {dict.actions.noResults}
          </div>
        ) : (
          <div className="mt-7 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filteredServices.map((service) => {
              const isExpanded = expandedServiceId === service.id;
              const waUrl = buildWhatsAppUrl(
                branding.whatsapp_number,
                `Hi ${branding.shop_name}, I need assistance with "${service.name}" (${service.price_text}).`
              );

              return (
                <article
                  key={service.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:-translate-y-0.5 hover:border-sky-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-sky-500/40"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300">
                        <DynamicIcon
                          name={service.icon_name}
                          className="h-5 w-5"
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        {service.is_featured ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                            <Star className="h-3 w-3" aria-hidden="true" />
                            {dict.actions.featured}
                          </span>
                        ) : null}
                        <span className="rounded-full border border-slate-200 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300">
                          {service.category}
                        </span>
                      </div>
                    </div>

                    <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
                      {service.name}
                    </h3>

                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                      {service.description}
                    </p>

                    <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                      {service.price_text ? (
                        <span className="rounded-lg bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                          {service.price_text}
                        </span>
                      ) : null}
                      {service.turnaround_time ? (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {service.turnaround_time}
                        </span>
                      ) : null}
                    </div>

                    {service.required_documents?.length > 0 ? (
                      <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedServiceId(isExpanded ? null : service.id)
                          }
                          className="flex w-full items-center justify-between text-xs font-semibold text-sky-700 hover:text-sky-600 dark:text-sky-300"
                        >
                          <span>
                            {isExpanded
                              ? dict.actions.hideChecklist
                              : `${dict.actions.viewChecklist} (${service.required_documents.length})`}
                          </span>
                          {isExpanded ? (
                            <ChevronUp className="h-4 w-4" />
                          ) : (
                            <ChevronDown className="h-4 w-4" />
                          )}
                        </button>

                        {isExpanded ? (
                          <ul className="mt-2.5 space-y-1.5 rounded-xl bg-slate-50 p-3 dark:bg-slate-950/60">
                            {service.required_documents.map((doc, idx) => {
                              const checked = Boolean(
                                checkedDocs[`${service.id}:${idx}`]
                              );
                              return (
                                <li key={`${doc}-${idx}`}>
                                  <button
                                    type="button"
                                    onClick={() => toggleDocCheck(service.id, idx)}
                                    className="flex w-full items-start gap-2 text-left text-xs text-slate-700 dark:text-slate-300"
                                  >
                                    {checked ? (
                                      <CheckSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                                    ) : (
                                      <Square className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                                    )}
                                    <span
                                      className={
                                        checked
                                          ? 'line-through opacity-70'
                                          : undefined
                                      }
                                    >
                                      {doc}
                                    </span>
                                  </button>
                                </li>
                              );
                            })}
                          </ul>
                        ) : null}
                      </div>
                    ) : null}
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-2">
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-sky-500"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      {dict.actions.bookService}
                    </a>
                    {service.action_route && service.action_route !== '#contact' ? (
                      <Link
                        href={service.action_route}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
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

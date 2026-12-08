import { ArrowRight, Phone, ShieldCheck } from 'lucide-react';
import { SafeImage } from '@/components/common/SafeImage';
import type {
  BrandingConfig,
  HeroConfig,
  TrustStatsConfig,
} from '@/types/database';

interface HeroSectionProps {
  hero: HeroConfig;
  branding: BrandingConfig;
  trustStats: TrustStatsConfig;
  localized: {
    heroBadge: string;
    heroHeadline: string;
    heroSubheadline: string;
    primaryCtaText: string;
    secondaryCtaText: string;
  };
}

export function HeroSection({
  hero,
  branding,
  trustStats,
  localized,
}: HeroSectionProps) {
  const enabledCertifications = (trustStats.certifications ?? []).filter(
    (c) => c.enabled
  );

  return (
    <section className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-b from-sky-50/70 via-white to-slate-50 dark:border-slate-800/80 dark:from-slate-900/90 dark:via-slate-950 dark:to-slate-950">
      <div className="pointer-events-none absolute inset-x-0 -top-40 -z-0 flex justify-center opacity-40 blur-3xl dark:opacity-25">
        <div className="h-72 w-[38rem] rounded-full bg-gradient-to-r from-sky-400 to-indigo-500" />
      </div>

      <div className="relative z-10 mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-16">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            {localized.heroBadge ? (
              <div className="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-sky-50 px-3.5 py-1 text-xs font-semibold text-sky-800 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {localized.heroBadge}
              </div>
            ) : null}

            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl sm:leading-tight dark:text-white">
              {localized.heroHeadline}
            </h1>

            <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
              {localized.heroSubheadline}
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              {localized.primaryCtaText ? (
                <a
                  href={hero.primary_cta_link || '#services'}
                  className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-500"
                >
                  {localized.primaryCtaText}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>
              ) : null}

              {localized.secondaryCtaText ? (
                <a
                  href={hero.secondary_cta_link || '#contact'}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  {localized.secondaryCtaText}
                </a>
              ) : null}

              {branding.phone ? (
                <a
                  href={`tel:${branding.phone.replace(/\s+/g, '')}`}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-600 transition hover:text-sky-700 dark:text-slate-300 dark:hover:text-sky-300"
                >
                  <Phone className="h-4 w-4" aria-hidden="true" />
                  {branding.phone}
                </a>
              ) : null}
            </div>

            {/* Trust Stats */}
            {trustStats.stats?.length > 0 ? (
              <div className="mt-9 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {trustStats.stats.map((stat, idx) => (
                  <div
                    key={`${stat.label}-${idx}`}
                    className="rounded-xl border border-slate-200/90 bg-white/90 p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900/70"
                  >
                    <div className="text-xl font-bold text-slate-900 dark:text-white">
                      {stat.value}
                    </div>
                    <div className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                      {stat.label}
                    </div>
                  </div>
                ))}
              </div>
            ) : null}

            {/* Certification Badges */}
            {enabledCertifications.length > 0 ? (
              <div className="mt-6 flex flex-wrap items-center gap-3">
                {enabledCertifications.map((cert, idx) => (
                  <div
                    key={`${cert.name}-${idx}`}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white/80 px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-300"
                  >
                    <SafeImage
                      src={cert.badge_url}
                      fallbackSrc="/images/defaults/badge-csc.svg"
                      alt={cert.name}
                      className="h-5 w-5 rounded object-contain"
                    />
                    <span>{cert.name}</span>
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 shadow-xl dark:border-slate-800">
              <SafeImage
                src={hero.hero_image_url}
                fallbackSrc="/images/defaults/hero-cafe.svg"
                alt={localized.heroHeadline}
                loading="eager"
                className="aspect-[4/3] w-full object-cover"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

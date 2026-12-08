import { ArrowUpRight, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { DynamicIcon } from '@/components/common/DynamicIcon';
import type { UiDictionary } from '@/lib/i18n/landingTranslations';
import type { FeatureCardItem } from '@/types/database';

interface FeaturesSectionProps {
  heading: string;
  subheading: string;
  featureCards: FeatureCardItem[];
  dict: UiDictionary;
}

export function FeaturesSection({
  heading,
  subheading,
  featureCards,
  dict,
}: FeaturesSectionProps) {
  const enabledCards = featureCards.filter((card) => card.enabled);

  return (
    <section
      id="features"
      className="scroll-mt-20 border-b border-slate-200 bg-white py-14 dark:border-slate-800/80 dark:bg-slate-950"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {dict.navLabels.features}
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

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {enabledCards.map((card) => (
            <Link
              key={card.id || card.title}
              href={card.route || '/'}
              className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50 to-white p-5 transition hover:-translate-y-0.5 hover:border-indigo-400 hover:shadow-md dark:border-slate-800 dark:from-slate-900 dark:to-slate-950 dark:hover:border-indigo-500/50"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 transition group-hover:bg-indigo-600 group-hover:text-white dark:bg-indigo-500/15 dark:text-indigo-300">
                    <DynamicIcon name={card.icon_name} className="h-5 w-5" />
                  </div>
                  {card.badge_text ? (
                    <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-300">
                      {card.badge_text}
                    </span>
                  ) : null}
                </div>

                <h3 className="mt-4 text-base font-bold text-slate-900 dark:text-white">
                  {card.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {card.description}
                </p>
              </div>

              <div className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 group-hover:text-indigo-500 dark:text-indigo-300">
                {dict.actions.openTool}
                <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

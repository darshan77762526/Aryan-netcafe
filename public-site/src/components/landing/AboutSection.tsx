import { MessageCircle, Phone, Users } from 'lucide-react';
import { SafeImage } from '@/components/common/SafeImage';
import type { UiDictionary } from '@/lib/i18n/landingTranslations';
import { buildWhatsAppUrl } from '@/lib/utils/whatsapp';
import type { OwnerRow } from '@/types/database';

interface AboutSectionProps {
  heading: string;
  subheading: string;
  owners: OwnerRow[];
  dict: UiDictionary;
}

export function AboutSection({
  heading,
  subheading,
  owners,
  dict,
}: AboutSectionProps) {
  return (
    <section
      id="about"
      className="scroll-mt-20 border-b border-slate-200 bg-white py-14 dark:border-slate-800/80 dark:bg-slate-950"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            {dict.navLabels.about}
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

        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {owners.map((owner) => {
            const waUrl = buildWhatsAppUrl(
              owner.whatsapp || owner.phone,
              `Hi ${owner.name}, I found your contact on the website and need assistance.`
            );

            return (
              <article
                key={owner.id}
                className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-slate-50/70 p-6 sm:flex-row dark:border-slate-800 dark:bg-slate-900/60"
              >
                <SafeImage
                  src={owner.photo_url}
                  fallbackSrc="/images/defaults/owner-1.svg"
                  alt={owner.name}
                  className="h-24 w-24 shrink-0 rounded-2xl border border-slate-200 bg-slate-900 object-cover dark:border-slate-700"
                />

                <div className="flex flex-1 flex-col justify-between">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                        {owner.name}
                      </h3>
                      {owner.experience_years > 0 ? (
                        <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-semibold text-sky-800 dark:bg-sky-500/15 dark:text-sky-300">
                          {owner.experience_years}+ {dict.actions.yearsExp}
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-300">
                      {owner.role}
                    </p>
                    {owner.bio ? (
                      <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                        {owner.bio}
                      </p>
                    ) : null}

                    {owner.specialties?.length > 0 ? (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {owner.specialties.map((spec) => (
                          <span
                            key={spec}
                            className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                          >
                            {spec}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2.5">
                    {owner.whatsapp || owner.phone ? (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        WhatsApp
                      </a>
                    ) : null}
                    {owner.phone ? (
                      <a
                        href={`tel:${owner.phone.replace(/\s+/g, '')}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        {owner.phone}
                      </a>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

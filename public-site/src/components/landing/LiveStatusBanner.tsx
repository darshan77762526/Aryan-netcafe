'use client';

import { Megaphone, X } from 'lucide-react';
import { useState } from 'react';
import type { LiveStatusConfig } from '@/types/database';
import type { UiDictionary } from '@/lib/i18n/landingTranslations';

interface LiveStatusBannerProps {
  liveStatus: LiveStatusConfig;
  waitTimeText: string;
  bannerNotice: string;
  dict: UiDictionary;
}

export function LiveStatusBanner({
  liveStatus,
  waitTimeText,
  bannerNotice,
  dict,
}: LiveStatusBannerProps) {
  const [dismissed, setDismissed] = useState(false);

  const statusStyles = {
    open: {
      dot: 'bg-emerald-400',
      ring: 'bg-emerald-400/40',
      pill: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
      label: dict.statusLabels.open,
    },
    busy: {
      dot: 'bg-amber-400',
      ring: 'bg-amber-400/40',
      pill: 'border-amber-500/30 bg-amber-500/15 text-amber-700 dark:text-amber-300',
      label: dict.statusLabels.busy,
    },
    closed: {
      dot: 'bg-rose-500',
      ring: 'bg-rose-500/40',
      pill: 'border-rose-500/30 bg-rose-500/15 text-rose-700 dark:text-rose-300',
      label: dict.statusLabels.closed,
    },
  }[liveStatus.status];

  if (dismissed && !waitTimeText) return null;

  return (
    <div className="border-b border-slate-200 bg-slate-100/90 text-xs text-slate-700 dark:border-slate-800/80 dark:bg-slate-900/90 dark:text-slate-200">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-semibold ${statusStyles.pill}`}
          >
            <span className="relative flex h-2 w-2">
              <span
                className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${statusStyles.ring}`}
              />
              <span
                className={`relative inline-flex h-2 w-2 rounded-full ${statusStyles.dot}`}
              />
            </span>
            {statusStyles.label}
          </span>
          {waitTimeText ? (
            <span className="font-medium text-slate-600 dark:text-slate-300">
              {waitTimeText}
            </span>
          ) : null}
        </div>

        {!dismissed && bannerNotice ? (
          <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
            <Megaphone
              className="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400"
              aria-hidden="true"
            />
            <span className="line-clamp-1 font-medium">{bannerNotice}</span>
            <button
              type="button"
              onClick={() => setDismissed(true)}
              aria-label="Dismiss announcement"
              className="rounded p-0.5 text-slate-400 transition hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

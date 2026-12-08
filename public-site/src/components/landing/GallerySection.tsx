'use client';

import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Expand,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { SafeImage } from '@/components/common/SafeImage';
import type { UiDictionary } from '@/lib/i18n/landingTranslations';
import type { ShopGalleryRow } from '@/types/database';

interface GallerySectionProps {
  heading: string;
  subheading: string;
  gallery: ShopGalleryRow[];
  dict: UiDictionary;
}

export function GallerySection({
  heading,
  subheading,
  gallery,
  dict,
}: GallerySectionProps) {
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const categories = useMemo(() => {
    const unique = Array.from(
      new Set(gallery.map((item) => item.category).filter(Boolean))
    );
    return ['ALL', ...unique];
  }, [gallery]);

  const filteredGallery = useMemo(() => {
    if (selectedCategory === 'ALL') return gallery;
    return gallery.filter((item) => item.category === selectedCategory);
  }, [gallery, selectedCategory]);

  useEffect(() => {
    if (activeIndex === null) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveIndex(null);
      if (e.key === 'ArrowRight') {
        setActiveIndex((prev) =>
          prev === null ? null : (prev + 1) % filteredGallery.length
        );
      }
      if (e.key === 'ArrowLeft') {
        setActiveIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + filteredGallery.length) % filteredGallery.length
        );
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [activeIndex, filteredGallery.length]);

  const activeItem =
    activeIndex !== null ? filteredGallery[activeIndex] ?? null : null;

  return (
    <section
      id="gallery"
      className="scroll-mt-20 border-b border-slate-200 bg-slate-50 py-14 dark:border-slate-800/80 dark:bg-slate-900/40"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
              <Camera className="h-3.5 w-3.5" aria-hidden="true" />
              {dict.navLabels.gallery}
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

          {categories.length > 2 ? (
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat);
                    setActiveIndex(null);
                  }}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    selectedCategory === cat
                      ? 'bg-sky-600 text-white'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  {cat === 'ALL' ? dict.actions.allCategories : cat}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredGallery.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className="group overflow-hidden rounded-2xl border border-slate-200 bg-white text-left shadow-xs transition hover:border-sky-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-900">
                <SafeImage
                  src={item.image_url}
                  fallbackSrc="/images/defaults/gallery-workstations.svg"
                  alt={item.caption || item.category}
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />
                <span className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-slate-950/70 text-white opacity-0 transition group-hover:opacity-100">
                  <Expand className="h-4 w-4" />
                </span>
              </div>
              <div className="p-4">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-sky-600 dark:text-sky-400">
                  {item.category}
                </span>
                <p className="mt-1 text-sm font-medium text-slate-800 dark:text-slate-200">
                  {item.caption}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Lightbox Modal */}
      {activeItem ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-xs"
          onClick={() => setActiveIndex(null)}
          role="dialog"
          aria-modal="true"
          aria-label={activeItem.caption || 'Gallery preview'}
        >
          <div
            className="relative w-full max-w-4xl overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setActiveIndex(null)}
              aria-label="Close gallery preview"
              className="absolute right-3 top-3 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full bg-slate-950/80 text-white hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="relative bg-slate-950">
              <SafeImage
                src={activeItem.image_url}
                fallbackSrc="/images/defaults/gallery-workstations.svg"
                alt={activeItem.caption || activeItem.category}
                className="max-h-[75vh] w-full object-contain"
              />
              {filteredGallery.length > 1 ? (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveIndex((prev) =>
                        prev === null
                          ? 0
                          : (prev - 1 + filteredGallery.length) %
                            filteredGallery.length
                      )
                    }
                    aria-label="Previous image"
                    className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-slate-950/80 p-2 text-white hover:bg-slate-800"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveIndex((prev) =>
                        prev === null ? 0 : (prev + 1) % filteredGallery.length
                      )
                    }
                    aria-label="Next image"
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-slate-950/80 p-2 text-white hover:bg-slate-800"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              ) : null}
            </div>

            <div className="flex items-center justify-between gap-4 p-4 text-sm text-slate-200">
              <div>
                <span className="mr-2 rounded bg-sky-500/20 px-2 py-0.5 text-xs font-semibold text-sky-300">
                  {activeItem.category}
                </span>
                {activeItem.caption}
              </div>
              <span className="shrink-0 text-xs text-slate-400">
                {(activeIndex ?? 0) + 1} / {filteredGallery.length}
              </span>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}

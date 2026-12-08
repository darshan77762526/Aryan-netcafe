'use client';

import {
  ArrowDown,
  ArrowUp,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Save,
  UploadCloud,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { ConfirmDeleteButton } from '@/components/admin/shared/ConfirmDeleteButton';
import { SafeImage } from '@/components/common/SafeImage';
import { triggerLandingPageRevalidation } from '@/lib/revalidate';
import {
  deleteGalleryItem,
  saveGalleryItem,
} from '@/lib/supabase/mutations';
import { uploadSiteAsset } from '@/lib/supabase/storage';
import {
  compressImageFile,
  formatBytes,
} from '@/lib/utils/imageCompression';
import type { ShopGalleryRow } from '@/types/database';

interface GalleryManagerProps {
  gallery: ShopGalleryRow[];
  supabaseConfigured: boolean;
  onChange: (next: ShopGalleryRow[]) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
  onDirtyChange?: (dirty: boolean) => void;
  onRegisterSaveHandler?: (handler: (() => Promise<void>) | null) => void;
}

export function GalleryManager({
  gallery,
  supabaseConfigured,
  onChange,
  onNotify,
  onDirtyChange,
  onRegisterSaveHandler,
}: GalleryManagerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [uploadCategory, setUploadCategory] = useState('Workspace');
  const [uploadingCount, setUploadingCount] = useState(0);
  const [uploadSummary, setUploadSummary] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [dirtyIds, setDirtyIds] = useState<string[]>([]);

  const sortedGallery = useMemo(
    () => [...gallery].sort((a, b) => a.sort_order - b.sort_order),
    [gallery]
  );

  const handleMultiUpload = async (fileList: FileList | File[]) => {
    if (!supabaseConfigured) {
      onNotify('error', 'Configure Supabase in .env.local before uploading.');
      return;
    }

    const files = Array.from(fileList).filter((f) =>
      f.type.startsWith('image/')
    );
    if (files.length === 0) {
      onNotify('error', 'Please select valid image files (JPG, PNG, WebP).');
      return;
    }

    setUploadingCount(files.length);
    setUploadSummary(null);
    let nextSortOrder = sortedGallery.length + 1;
    let totalSavedBytes = 0;
    const newlyAdded: ShopGalleryRow[] = [];

    try {
      for (const rawFile of files) {
        const compressed = await compressImageFile(rawFile, {
          maxWidth: 1600,
          maxHeight: 1600,
          quality: 0.82,
        });
        totalSavedBytes += Math.max(
          0,
          compressed.originalSize - compressed.compressedSize
        );

        const uploaded = await uploadSiteAsset({
          file: compressed.file,
          folder: 'gallery',
        });

        const captionFromName = rawFile.name
          .replace(/\.[^/.]+$/, '')
          .replace(/[-_]+/g, ' ')
          .trim();

        const created = await saveGalleryItem({
          image_url: uploaded.url,
          caption: captionFromName || 'NetCafe Facility',
          category: uploadCategory.trim() || 'Workspace',
          sort_order: nextSortOrder++,
          is_active: true,
        });

        newlyAdded.push(created);
      }

      const merged = [
        ...gallery.filter((g) => !g.id.startsWith('fallback-')),
        ...newlyAdded,
      ];
      onChange(merged);
      await triggerLandingPageRevalidation();

      const savedNote =
        totalSavedBytes > 0
          ? ` (saved ${formatBytes(totalSavedBytes)} via client-side compression)`
          : '';
      const msg = `Uploaded ${newlyAdded.length} photo${newlyAdded.length === 1 ? '' : 's'} to site-assets/gallery/${savedNote}.`;
      setUploadSummary(msg);
      onNotify('success', msg);
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Multi-image upload failed.'
      );
    } finally {
      setUploadingCount(0);
    }
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    if (uploadingCount > 0) return;
    if (e.dataTransfer.files?.length) {
      void handleMultiUpload(e.dataTransfer.files);
    }
  };

  const updateLocalField = (
    id: string,
    patch: Partial<ShopGalleryRow>
  ) => {
    onChange(
      gallery.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
    if (!id.startsWith('fallback-')) {
      setDirtyIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
      onDirtyChange?.(true);
    }
  };

  const handleSaveRow = async (item: ShopGalleryRow) => {
    if (!supabaseConfigured || item.id.startsWith('fallback-')) {
      onNotify('error', 'Upload real gallery photos or seed DB first.');
      return;
    }
    setSavingId(item.id);
    try {
      const saved = await saveGalleryItem(item);
      onChange(gallery.map((g) => (g.id === saved.id ? saved : g)));
      setDirtyIds((prev) => {
        const remaining = prev.filter((d) => d !== saved.id);
        onDirtyChange?.(remaining.length > 0);
        return remaining;
      });
      await triggerLandingPageRevalidation();
      onNotify('success', 'Gallery photo details updated.');
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Failed to update photo.'
      );
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveAllDirty = async () => {
    const dirtyItems = gallery.filter(
      (item) => dirtyIds.includes(item.id) && !item.id.startsWith('fallback-')
    );
    if (dirtyItems.length > 0 && supabaseConfigured) {
      const savedRows = await Promise.all(
        dirtyItems.map((item) => saveGalleryItem(item))
      );
      const savedMap = new Map(savedRows.map((row) => [row.id, row]));
      onChange(gallery.map((g) => savedMap.get(g.id) ?? g));
      setDirtyIds([]);
      onDirtyChange?.(false);
    }
    await triggerLandingPageRevalidation();
    onNotify(
      'success',
      dirtyItems.length > 0
        ? `Saved ${dirtyItems.length} gallery photo update(s) & published live.`
        : 'Gallery synced & live landing page revalidated.'
    );
  };

  const saveRef = useRef<() => Promise<void>>(async () => {});
  useEffect(() => {
    saveRef.current = handleSaveAllDirty;
  });
  useEffect(() => {
    if (!onRegisterSaveHandler) return;
    onRegisterSaveHandler(() => saveRef.current());
    return () => onRegisterSaveHandler(null);
  }, [onRegisterSaveHandler]);

  const handleMove = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= sortedGallery.length) return;
    const current = sortedGallery[index];
    const swapWith = sortedGallery[target];
    if (
      current.id.startsWith('fallback-') ||
      swapWith.id.startsWith('fallback-')
    ) {
      onNotify('error', 'Seed DB or upload live photos before reordering.');
      return;
    }

    try {
      const [u1, u2] = await Promise.all([
        saveGalleryItem({ ...current, sort_order: target + 1 }),
        saveGalleryItem({ ...swapWith, sort_order: index + 1 }),
      ]);
      onChange(
        gallery.map((g) => (g.id === u1.id ? u1 : g.id === u2.id ? u2 : g))
      );
      await triggerLandingPageRevalidation();
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Failed to reorder gallery.'
      );
    }
  };

  const handleDelete = async (item: ShopGalleryRow) => {
    try {
      await deleteGalleryItem(item.id, item.image_url);
      onChange(gallery.filter((g) => g.id !== item.id));
      await triggerLandingPageRevalidation();
      onNotify('success', 'Photo removed from gallery and Supabase Storage.');
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Failed to delete gallery photo.'
      );
    }
  };

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-400">
            <Camera className="h-3.5 w-3.5" />
            Shop Photo Gallery Manager
          </div>
          <h2 className="mt-1 text-lg font-bold text-white">
            Drag-and-Drop Multi-Image Uploader (Client-Compressed)
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs font-medium text-slate-400">
            Default Category:
          </label>
          <input
            type="text"
            value={uploadCategory}
            onChange={(e) => setUploadCategory(e.target.value)}
            className="w-36 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
          />
        </div>
      </div>

      {/* Multi-file Drop Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        className={`mt-5 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition ${
          dragOver
            ? 'border-sky-400 bg-sky-500/10'
            : 'border-slate-700 bg-slate-950/60'
        }`}
      >
        {uploadingCount > 0 ? (
          <Loader2 className="h-8 w-8 animate-spin text-sky-400" />
        ) : (
          <UploadCloud className="h-8 w-8 text-sky-400" />
        )}
        <p className="mt-3 text-sm font-semibold text-white">
          {uploadingCount > 0
            ? `Compressing & uploading ${uploadingCount} image(s)...`
            : 'Drag & drop multiple shop photos here'}
        </p>
        <p className="mt-1 text-xs text-slate-400">
          Images are automatically resized &amp; compressed to WebP before
          uploading to <code>site-assets/gallery/</code>.
        </p>
        <button
          type="button"
          disabled={!supabaseConfigured || uploadingCount > 0}
          onClick={() => fileInputRef.current?.click()}
          className="mt-4 w-full rounded-xl bg-sky-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-sky-500 disabled:opacity-50 sm:w-auto sm:py-2"
        >
          Choose or Take Photos
        </button>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) {
              void handleMultiUpload(e.target.files);
            }
            e.target.value = '';
          }}
        />

        {uploadSummary ? (
          <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            {uploadSummary}
          </p>
        ) : null}
      </div>

      {/* Gallery Grid */}
      <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {sortedGallery.map((item, idx) => (
          <div
            key={item.id}
            className={`flex flex-col justify-between overflow-hidden rounded-2xl border bg-slate-950/70 ${
              item.is_active ? 'border-slate-800' : 'border-slate-800/50 opacity-65'
            }`}
          >
            <div className="aspect-[16/10] w-full bg-slate-900">
              <SafeImage
                src={item.image_url}
                fallbackSrc="/images/defaults/gallery-workstations.svg"
                alt={item.caption}
                className="h-full w-full object-cover"
              />
            </div>

            <div className="space-y-2.5 p-4">
              <input
                type="text"
                value={item.category}
                onChange={(e) =>
                  updateLocalField(item.id, { category: e.target.value })
                }
                placeholder="Category"
                className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-sky-300 focus:border-sky-500 focus:outline-none"
              />
              <input
                type="text"
                value={item.caption}
                onChange={(e) =>
                  updateLocalField(item.id, { caption: e.target.value })
                }
                placeholder="Photo caption..."
                className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none"
              />

              <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => handleMove(idx, -1)}
                    className="rounded-lg border border-slate-800 p-1.5 text-slate-400 hover:bg-slate-800 disabled:opacity-30"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === sortedGallery.length - 1}
                    onClick={() => handleMove(idx, 1)}
                    className="rounded-lg border border-slate-800 p-1.5 text-slate-400 hover:bg-slate-800 disabled:opacity-30"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleSaveRow({ ...item, is_active: !item.is_active })
                    }
                    className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${
                      item.is_active
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {item.is_active ? (
                      <Eye className="h-3.5 w-3.5" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={
                      savingId === item.id || item.id.startsWith('fallback-')
                    }
                    onClick={() => handleSaveRow(item)}
                    className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-sky-500 disabled:opacity-40"
                  >
                    {savingId === item.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Save className="h-3 w-3" />
                    )}
                    Save
                  </button>
                  <ConfirmDeleteButton
                    onConfirm={() => handleDelete(item)}
                    disabled={item.id.startsWith('fallback-')}
                  />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

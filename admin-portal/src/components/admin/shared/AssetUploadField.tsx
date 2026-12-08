'use client';

import {
  CheckCircle2,
  ImagePlus,
  Loader2,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { useRef, useState, type DragEvent } from 'react';
import { SafeImage } from '@/components/common/SafeImage';
import { uploadSiteAsset } from '@/lib/supabase/storage';
import {
  compressImageFile,
  formatBytes,
} from '@/lib/utils/imageCompression';
import type { AssetFolder } from '@/types/database';

interface AssetUploadFieldProps {
  label: string;
  folder: AssetFolder;
  value: string;
  onChange: (nextUrl: string) => void;
  fallbackSrc?: string;
  circular?: boolean;
  maxDimension?: number;
  helperText?: string;
  disabled?: boolean;
}

export function AssetUploadField({
  label,
  folder,
  value,
  onChange,
  fallbackSrc = '/images/defaults/logo.svg',
  circular = false,
  maxDimension = 1200,
  helperText,
  disabled = false,
}: AssetUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [uploadNote, setUploadNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (rawFile: File) => {
    setError(null);
    setUploadNote(null);
    setUploading(true);

    try {
      const compressed = await compressImageFile(rawFile, {
        maxWidth: maxDimension,
        maxHeight: maxDimension,
        quality: 0.84,
      });

      // Note: do NOT pass previousUrl here so live assets stay intact if the
      // user cancels/navigates away before saving; mutations.ts cleans up
      // replaced storage objects once the DB write commits.
      const result = await uploadSiteAsset({
        file: compressed.file,
        folder,
      });

      onChange(result.url);
      setUploadNote(
        compressed.wasCompressed
          ? `Compressed ${formatBytes(compressed.originalSize)} → ${formatBytes(compressed.compressedSize)} & uploaded`
          : `Uploaded (${formatBytes(compressed.compressedSize)})`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    if (disabled || uploading) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFile(file);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-semibold text-slate-300">{label}</label>
        {value ? (
          <button
            type="button"
            onClick={() => {
              onChange('');
              setUploadNote(null);
            }}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-400 hover:text-rose-300"
          >
            <Trash2 className="h-3 w-3" />
            Clear
          </button>
        ) : null}
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        className={`flex flex-col gap-3.5 rounded-xl border border-dashed p-3.5 transition sm:flex-row sm:items-center sm:gap-4 ${
          dragOver
            ? 'border-sky-400 bg-sky-500/10'
            : 'border-slate-700 bg-slate-950/60'
        }`}
      >
        <div
          className={`shrink-0 overflow-hidden border border-slate-700 bg-slate-900 ${
            circular ? 'h-16 w-16 rounded-full' : 'h-16 w-24 rounded-lg'
          }`}
        >
          {value ? (
            <SafeImage
              src={value}
              fallbackSrc={fallbackSrc}
              alt={label}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-slate-600">
              <ImagePlus className="h-5 w-5" />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={disabled || uploading}
              onClick={() => inputRef.current?.click()}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-800 px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-700 disabled:opacity-50 sm:w-auto sm:py-1.5"
            >
              {uploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <UploadCloud className="h-3.5 w-3.5 text-sky-400" />
              )}
              {uploading ? 'Compressing & Uploading...' : 'Upload Image'}
            </button>
            <span className="text-[11px] text-slate-500">
              or drag &amp; drop to <code>site-assets/{folder}/</code>
            </span>
          </div>

          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml,image/avif"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleFile(file);
              e.target.value = '';
            }}
          />

          <input
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="https://... or /images/defaults/..."
            className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
          />

          {helperText ? (
            <p className="text-[11px] text-slate-500">{helperText}</p>
          ) : null}

          {uploadNote ? (
            <p className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400">
              <CheckCircle2 className="h-3 w-3" />
              {uploadNote}
            </p>
          ) : null}

          {error ? (
            <p className="text-[11px] font-medium text-rose-400">{error}</p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

'use client';

import imageCompression from 'browser-image-compression';
import {
  ArrowDown,
  ArrowUp,
  Crop,
  Download,
  FileStack,
  Loader2,
  Printer,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { PDFDocument } from 'pdf-lib';
import { useEffect, useRef, useState } from 'react';
import { savePendingPrintFiles } from '@/lib/utils/fileTransfer';
import { formatBytes } from '@/lib/utils/imageCompression';

interface PhotoPreset {
  id: string;
  label: string;
  width: number;
  height: number;
  minKb: number;
  maxKb: number;
  note: string;
}

const EXAM_PRESETS: PhotoPreset[] = [
  {
    id: 'ssc-photo',
    label: 'SSC / UPSC Photo (20–50 KB)',
    width: 350,
    height: 450,
    minKb: 20,
    maxKb: 50,
    note: '3.5 × 4.5 cm portrait aspect • 20KB to 50KB JPEG',
  },
  {
    id: 'ssc-sign',
    label: 'SSC / UPSC Signature (10–20 KB)',
    width: 300,
    height: 120,
    minKb: 10,
    maxKb: 20,
    note: '4.0 × 2.0 cm landscape signature • 10KB to 20KB JPEG',
  },
  {
    id: 'mpsc-cet',
    label: 'MPSC / CET Photo (15–50 KB)',
    width: 320,
    height: 400,
    minKb: 15,
    maxKb: 50,
    note: 'MahaOnline / CET portal standard • 15KB to 50KB JPEG',
  },
  {
    id: 'passport',
    label: 'Passport Print Ready (3.5×4.5 cm @ 300 DPI)',
    width: 413,
    height: 531,
    minKb: 30,
    maxKb: 120,
    note: 'High-DPI studio crop (413 × 531 px)',
  },
];

interface PhotoPdfToolsProps {
  initialTab?: 'resizer' | 'pdf';
}

async function resizeImageWithPreset(
  file: File,
  preset: PhotoPreset
): Promise<File> {
  const objectUrl = URL.createObjectURL(file);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new window.Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not load selected image.'));
    el.src = objectUrl;
  });
  URL.revokeObjectURL(objectUrl);

  const canvas = document.createElement('canvas');
  canvas.width = preset.width;
  canvas.height = preset.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unsupported in this browser.');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, preset.width, preset.height);

  const srcRatio = img.naturalWidth / img.naturalHeight;
  const dstRatio = preset.width / preset.height;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (srcRatio > dstRatio) {
    sw = img.naturalHeight * dstRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / dstRatio;
    sy = (img.naturalHeight - sh) / 2;
  }

  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, preset.width, preset.height);

  const rawBlob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', 0.92)
  );
  if (!rawBlob) throw new Error('Image encoding failed.');

  const baseCanvasFile = new File(
    [rawBlob],
    `${preset.id}-${Date.now()}.jpg`,
    { type: 'image/jpeg' }
  );

  if (baseCanvasFile.size <= preset.maxKb * 1024) {
    return baseCanvasFile;
  }

  const compressedBlob = await imageCompression(baseCanvasFile, {
    maxSizeMB: Math.max(0.015, (preset.maxKb - 2) / 1024),
    maxWidthOrHeight: Math.max(preset.width, preset.height),
    useWebWorker: true,
    fileType: 'image/jpeg',
  });
  return new File([compressedBlob], baseCanvasFile.name, {
    type: 'image/jpeg',
  });
}

async function mergeImagesIntoPdf(
  images: File[],
  targetMaxKb: number
): Promise<File> {
  const perImageBudgetMb = Math.max(
    0.025,
    (targetMaxKb * 0.85) / images.length / 1024
  );

  const doc = await PDFDocument.create();
  for (const rawFile of images) {
    const compressed = await imageCompression(rawFile, {
      maxSizeMB: perImageBudgetMb,
      maxWidthOrHeight: 1400,
      useWebWorker: true,
      fileType: 'image/jpeg',
    });
    const bytes = await compressed.arrayBuffer();
    const embedded = await doc.embedJpg(bytes);
    const page = doc.addPage([embedded.width, embedded.height]);
    page.drawImage(embedded, {
      x: 0,
      y: 0,
      width: embedded.width,
      height: embedded.height,
    });
  }

  const pdfBytes = await doc.save();
  return new File(
    [new Uint8Array(pdfBytes)],
    `merged-documents-${Date.now()}.pdf`,
    { type: 'application/pdf' }
  );
}

export function PhotoPdfTools({ initialTab = 'resizer' }: PhotoPdfToolsProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'resizer' | 'pdf'>(initialTab);

  // Resizer state
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedPreset, setSelectedPreset] = useState<PhotoPreset>(
    EXAM_PRESETS[0]
  );
  const [sourcePhoto, setSourcePhoto] = useState<File | null>(null);
  const [processedPhoto, setProcessedPhoto] = useState<{
    file: File;
    previewUrl: string;
    originalSize: number;
  } | null>(null);
  const [processingPhoto, setProcessingPhoto] = useState(false);

  // PDF Merger state
  const pdfImagesInputRef = useRef<HTMLInputElement | null>(null);
  const [pdfImages, setPdfImages] = useState<File[]>([]);
  const [targetMaxKb, setTargetMaxKb] = useState(200);
  const [mergedPdf, setMergedPdf] = useState<{
    file: File;
    pageCount: number;
  } | null>(null);
  const [mergingPdf, setMergingPdf] = useState(false);
  const [toolError, setToolError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (processedPhoto?.previewUrl) {
        URL.revokeObjectURL(processedPhoto.previewUrl);
      }
    };
  }, [processedPhoto]);

  const runPhotoResize = async (file: File, preset: PhotoPreset) => {
    setToolError(null);
    setProcessingPhoto(true);
    try {
      const finalFile = await resizeImageWithPreset(file, preset);
      const previewUrl = URL.createObjectURL(finalFile);
      setProcessedPhoto((prev) => {
        if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
        return {
          file: finalFile,
          previewUrl,
          originalSize: file.size,
        };
      });
    } catch (err) {
      setToolError(
        err instanceof Error ? err.message : 'Failed to process image.'
      );
    } finally {
      setProcessingPhoto(false);
    }
  };

  const handleBuildPdf = async () => {
    if (pdfImages.length === 0) {
      setToolError('Add at least one image to merge into PDF.');
      return;
    }
    setToolError(null);
    setMergingPdf(true);

    try {
      const pdfFile = await mergeImagesIntoPdf(pdfImages, targetMaxKb);
      setMergedPdf({ file: pdfFile, pageCount: pdfImages.length });
    } catch (err) {
      setToolError(
        err instanceof Error ? err.message : 'Failed to merge images into PDF.'
      );
    } finally {
      setMergingPdf(false);
    }
  };

  const sendToPrintQueue = async (fileToSend: File) => {
    await savePendingPrintFiles([fileToSend]);
    router.push('/print');
  };

  const downloadFile = (file: File) => {
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
          <Crop className="h-3.5 w-3.5" />
          100% Client-Side • Zero Server Upload
        </div>
        <h1 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl dark:text-white">
          Free Student Photo, Sign &amp; PDF Micro-Tools
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Everything runs inside your browser—perfect for SSC, UPSC, MPSC, CET, and MahaDBT uploads.
        </p>
      </div>

      {/* Mode Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('resizer')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
            activeTab === 'resizer'
              ? 'bg-sky-600 text-white shadow-sm'
              : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
          }`}
        >
          <Crop className="h-4 w-4" />
          Exam Photo &amp; Sign Resizer
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('pdf')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
            activeTab === 'pdf'
              ? 'bg-sky-600 text-white shadow-sm'
              : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
          }`}
        >
          <FileStack className="h-4 w-4" />
          Image-to-PDF Merger (&lt; 200 KB)
        </button>
      </div>

      {toolError ? (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-300">
          {toolError}
        </div>
      ) : null}

      {activeTab === 'resizer' ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white/90 p-5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900/80">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              1. Pick Exam Portal Preset
            </h2>
            <div className="space-y-2">
              {EXAM_PRESETS.map((preset) => {
                const active = selectedPreset.id === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setSelectedPreset(preset);
                      if (sourcePhoto) void runPhotoResize(sourcePhoto, preset);
                    }}
                    className={`w-full rounded-xl border p-3 text-left transition ${
                      active
                        ? 'border-sky-500 bg-sky-500/10'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      {preset.label}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {preset.width}×{preset.height}px • {preset.note}
                    </div>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-3 text-xs font-bold text-white hover:bg-sky-500"
            >
              <UploadCloud className="h-4 w-4" />
              {sourcePhoto ? 'Choose Another Image' : 'Upload Photo or Signature'}
            </button>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  setSourcePhoto(file);
                  void runPhotoResize(file, selectedPreset);
                }
                e.target.value = '';
              }}
            />
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white/90 p-5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900/80">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                2. Processed Preview &amp; KB Check
              </h2>
              {processingPhoto ? (
                <div className="flex h-60 items-center justify-center text-xs text-slate-500">
                  <Loader2 className="mr-2 h-5 w-5 animate-spin text-sky-500" />
                  Resizing &amp; compressing in browser...
                </div>
              ) : processedPhoto ? (
                <div className="mt-4 space-y-4">
                  <div className="flex justify-center rounded-xl border border-slate-200 bg-slate-100 p-4 dark:border-slate-800 dark:bg-slate-950">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={processedPhoto.previewUrl}
                      alt="Resized exam output"
                      className="max-h-56 rounded border border-slate-300 object-contain dark:border-slate-700"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center text-xs dark:bg-slate-950">
                    <div>
                      <div className="text-[10px] text-slate-400">Original</div>
                      <div className="font-bold">
                        {formatBytes(processedPhoto.originalSize)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400">Processed</div>
                      <div className="font-bold text-emerald-600 dark:text-emerald-400">
                        {formatBytes(processedPhoto.file.size)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400">Dimensions</div>
                      <div className="font-bold">
                        {selectedPreset.width}×{selectedPreset.height}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex h-60 items-center justify-center rounded-xl border border-dashed border-slate-300 text-xs text-slate-500 dark:border-slate-800">
                  Upload a photo to preview exact KB output.
                </div>
              )}
            </div>

            {processedPhoto ? (
              <div className="mt-5 space-y-2.5">
                <button
                  type="button"
                  onClick={() => downloadFile(processedPhoto.file)}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <Download className="h-4 w-4" />
                  Download Resized JPG ({formatBytes(processedPhoto.file.size)})
                </button>
                <button
                  type="button"
                  onClick={() => sendToPrintQueue(processedPhoto.file)}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-500"
                >
                  <Printer className="h-4 w-4" />
                  Need this printed? Send directly to Print Queue
                </button>
              </div>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="space-y-5 rounded-2xl border border-slate-200 bg-white/90 p-6 dark:border-slate-800 dark:bg-slate-900/80">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Multi-Image to Compressed PDF (&lt; {targetMaxKb} KB)
              </h2>
              <p className="text-xs text-slate-500">
                Add Aadhaar, marksheets, or certificates, reorder pages, and merge into a single portal-ready PDF.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs font-semibold text-slate-500">
                Max PDF KB:
              </label>
              <select
                value={targetMaxKb}
                onChange={(e) => setTargetMaxKb(Number(e.target.value))}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold dark:border-slate-800 dark:bg-slate-950"
              >
                <option value={150}>150 KB</option>
                <option value={200}>200 KB</option>
                <option value={300}>300 KB</option>
                <option value={500}>500 KB</option>
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={() => pdfImagesInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-sky-500"
          >
            <UploadCloud className="h-4 w-4" />
            Add Document Images
          </button>
          <input
            ref={pdfImagesInputRef}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) {
                setPdfImages((prev) => [
                  ...prev,
                  ...Array.from(e.target.files!),
                ]);
                setMergedPdf(null);
              }
              e.target.value = '';
            }}
          />

          {pdfImages.length > 0 ? (
            <div className="space-y-2">
              {pdfImages.map((img, idx) => (
                <div
                  key={`${img.name}-${idx}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950"
                >
                  <span className="truncate font-medium">
                    {idx + 1}. {img.name} ({formatBytes(img.size)})
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => {
                        const copy = [...pdfImages];
                        [copy[idx], copy[idx - 1]] = [copy[idx - 1], copy[idx]];
                        setPdfImages(copy);
                      }}
                      className="rounded p-1 hover:bg-slate-200 disabled:opacity-30 dark:hover:bg-slate-800"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === pdfImages.length - 1}
                      onClick={() => {
                        const copy = [...pdfImages];
                        [copy[idx], copy[idx + 1]] = [copy[idx + 1], copy[idx]];
                        setPdfImages(copy);
                      }}
                      className="rounded p-1 hover:bg-slate-200 disabled:opacity-30 dark:hover:bg-slate-800"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPdfImages((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="rounded p-1 text-rose-500 hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}

              <button
                type="button"
                disabled={mergingPdf}
                onClick={handleBuildPdf}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {mergingPdf ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <FileStack className="h-4 w-4" />
                )}
                {mergingPdf
                  ? 'Compressing & Merging PDF...'
                  : `Merge ${pdfImages.length} Pages into Compressed PDF`}
              </button>
            </div>
          ) : null}

          {mergedPdf ? (
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4">
              <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                PDF Ready: {mergedPdf.pageCount} page(s) •{' '}
                {formatBytes(mergedPdf.file.size)}
              </div>
              <div className="mt-3 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => downloadFile(mergedPdf.file)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                >
                  <Download className="h-4 w-4" />
                  Download Merged PDF
                </button>
                <button
                  type="button"
                  onClick={() => sendToPrintQueue(mergedPdf.file)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500"
                >
                  <Printer className="h-4 w-4" />
                  Need this printed? Send directly to Print Queue
                </button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}

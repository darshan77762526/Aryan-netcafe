export interface CompressionOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
}

export interface CompressionResult {
  file: File;
  originalSize: number;
  compressedSize: number;
  wasCompressed: boolean;
}

const SKIP_COMPRESSION_TYPES = new Set(['image/svg+xml', 'image/gif']);

/**
 * Compresses raster images (JPEG, PNG, WebP, AVIF) on the client via Canvas
 * before uploading to Supabase Storage, reducing bandwidth and staying safely
 * under the 5 MB bucket limit.
 */
export async function compressImageFile(
  file: File,
  options: CompressionOptions = {}
): Promise<CompressionResult> {
  const { maxWidth = 1600, maxHeight = 1600, quality = 0.82 } = options;

  if (
    typeof window === 'undefined' ||
    SKIP_COMPRESSION_TYPES.has(file.type) ||
    !file.type.startsWith('image/')
  ) {
    return {
      file,
      originalSize: file.size,
      compressedSize: file.size,
      wasCompressed: false,
    };
  }

  const imageUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new window.Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('Unable to decode image file.'));
      element.src = imageUrl;
    });

    const ratio = Math.min(
      1,
      maxWidth / (img.naturalWidth || maxWidth),
      maxHeight / (img.naturalHeight || maxHeight)
    );
    const targetWidth = Math.max(1, Math.round(img.naturalWidth * ratio));
    const targetHeight = Math.max(1, Math.round(img.naturalHeight * ratio));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return {
        file,
        originalSize: file.size,
        compressedSize: file.size,
        wasCompressed: false,
      };
    }

    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    // WebP preserves alpha transparency and yields strong compression in modern browsers.
    const outputType = 'image/webp';
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, outputType, quality)
    );

    if (!blob || (blob.size >= file.size && ratio === 1)) {
      return {
        file,
        originalSize: file.size,
        compressedSize: file.size,
        wasCompressed: false,
      };
    }

    const baseName = file.name.replace(/\.[^/.]+$/, '') || 'image';
    const compressedFile = new File([blob], `${baseName}.webp`, {
      type: outputType,
      lastModified: Date.now(),
    });

    return {
      file: compressedFile,
      originalSize: file.size,
      compressedSize: compressedFile.size,
      wasCompressed: true,
    };
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

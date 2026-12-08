import type { SupabaseClient } from '@supabase/supabase-js';
import type { AssetFolder, Database } from '@/types/database';
import { getSupabaseUrl } from '@/lib/env';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

export const SITE_ASSETS_BUCKET = 'site-assets';

export const ASSET_FOLDERS: readonly AssetFolder[] = [
  'branding',
  'gallery',
  'owners',
  'badges',
] as const;

export const MAX_ASSET_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/svg+xml',
  'image/avif',
]);

const MIME_TO_EXTENSION: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
  'image/avif': 'avif',
};

export interface UploadSiteAssetOptions {
  file: File;
  folder: AssetFolder;
  previousUrl?: string | null;
  client?: SupabaseClient<Database> | null;
}

export interface UploadSiteAssetResult {
  url: string;
  path: string;
  previousPathDeleted: string | null;
  cleanupWarning?: string;
}

function resolveClient(
  client?: SupabaseClient<Database> | null
): SupabaseClient<Database> {
  const resolved = client ?? getSupabaseBrowserClient();
  if (!resolved) {
    throw new Error(
      'Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local.'
    );
  }
  return resolved;
}

function sanitizeFileSlug(filename: string): string {
  const base = filename.replace(/\.[^/.]+$/, '');
  const slug = base
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return slug || 'asset';
}

function resolveFileExtension(file: File): string {
  const fromMime = MIME_TO_EXTENSION[file.type];
  if (fromMime) return fromMime;
  const fromName = file.name.split('.').pop()?.toLowerCase();
  if (fromName && /^[a-z0-9]{2,5}$/.test(fromName)) {
    return fromName;
  }
  return 'png';
}

function generateUniqueId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().split('-')[0];
  }
  return Math.random().toString(36).slice(2, 10);
}

/**
 * Extracts the bucket-relative object path (e.g. `branding/1700-logo.png`)
 * from a Supabase Storage URL or raw bucket path.
 * Returns null for local fallback paths (/images/...), data URLs, or external URLs.
 */
export function extractStoragePath(
  urlOrPath: string | null | undefined,
  bucket: string = SITE_ASSETS_BUCKET
): string | null {
  if (!urlOrPath) return null;
  const trimmed = urlOrPath.trim();
  if (!trimmed || trimmed.startsWith('/') || trimmed.startsWith('data:')) {
    return null;
  }

  // Raw relative path inside bucket, e.g. "branding/logo-123.png"
  if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
    const cleanRelative = trimmed.split('?')[0].replace(/^\/+/, '');
    const firstSegment = cleanRelative.split('/')[0] as AssetFolder;
    return ASSET_FOLDERS.includes(firstSegment) ? cleanRelative : null;
  }

  try {
    const parsedUrl = new URL(trimmed);
    const configuredUrl = getSupabaseUrl();
    if (configuredUrl) {
      const expectedHost = new URL(configuredUrl).hostname;
      if (parsedUrl.hostname !== expectedHost) {
        return null;
      }
    }

    const escapedBucket = bucket.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const storagePattern = new RegExp(
      `^/storage/v1/(?:object|render/image)/(?:public|sign|authenticated)/${escapedBucket}/(.+)$`
    );
    const match = parsedUrl.pathname.match(storagePattern);
    if (!match?.[1]) return null;

    const decodedPath = decodeURIComponent(match[1]).replace(/^\/+/, '');
    const firstSegment = decodedPath.split('/')[0] as AssetFolder;
    return ASSET_FOLDERS.includes(firstSegment) ? decodedPath : null;
  } catch {
    return null;
  }
}

/**
 * Validates that an image file meets type and 5 MB size constraints.
 */
export function validateImageFile(file: File): void {
  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
    throw new Error(
      `Unsupported image type "${file.type || 'unknown'}". Allowed formats: JPG, PNG, WebP, GIF, SVG, AVIF.`
    );
  }

  if (file.size <= 0) {
    throw new Error('Selected file is empty.');
  }

  if (file.size > MAX_ASSET_FILE_SIZE_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
    throw new Error(
      `Image is too large (${sizeMb} MB). Maximum allowed size is 5 MB.`
    );
  }
}

/**
 * Deletes an asset from the `site-assets` bucket if `urlOrPath` resolves
 * to a valid file inside one of the managed folders.
 */
export async function deleteSiteAsset(
  urlOrPath: string | null | undefined,
  client?: SupabaseClient<Database> | null
): Promise<{ deleted: boolean; path: string | null; error?: string }> {
  const path = extractStoragePath(urlOrPath);
  if (!path) {
    return { deleted: false, path: null };
  }

  const supabase = resolveClient(client);
  const { error } = await supabase.storage.from(SITE_ASSETS_BUCKET).remove([path]);

  if (error) {
    return { deleted: false, path, error: error.message };
  }

  return { deleted: true, path };
}

/**
 * Batch-deletes multiple `site-assets` objects from URLs or paths.
 */
export async function deleteSiteAssets(
  urlsOrPaths: Array<string | null | undefined>,
  client?: SupabaseClient<Database> | null
): Promise<{ deletedPaths: string[]; errors: string[] }> {
  const uniquePaths = Array.from(
    new Set(
      urlsOrPaths
        .map((item) => extractStoragePath(item))
        .filter((p): p is string => Boolean(p))
    )
  );

  if (uniquePaths.length === 0) {
    return { deletedPaths: [], errors: [] };
  }

  const supabase = resolveClient(client);
  const { error } = await supabase.storage
    .from(SITE_ASSETS_BUCKET)
    .remove(uniquePaths);

  if (error) {
    return { deletedPaths: [], errors: [error.message] };
  }

  return { deletedPaths: uniquePaths, errors: [] };
}

/**
 * Uploads an image into `site-assets/<folder>/` and automatically deletes the
 * previous asset from Storage once the replacement upload succeeds.
 */
export async function uploadSiteAsset({
  file,
  folder,
  previousUrl,
  client,
}: UploadSiteAssetOptions): Promise<UploadSiteAssetResult> {
  if (!ASSET_FOLDERS.includes(folder)) {
    throw new Error(
      `Invalid folder "${folder}". Expected one of: ${ASSET_FOLDERS.join(', ')}.`
    );
  }

  validateImageFile(file);

  const supabase = resolveClient(client);
  const ext = resolveFileExtension(file);
  const slug = sanitizeFileSlug(file.name);
  const uniquePath = `${folder}/${Date.now()}-${generateUniqueId()}-${slug}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from(SITE_ASSETS_BUCKET)
    .upload(uniquePath, file, {
      contentType: file.type,
      cacheControl: '3600',
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Storage upload failed: ${uploadError.message}`);
  }

  const { data: publicUrlData } = supabase.storage
    .from(SITE_ASSETS_BUCKET)
    .getPublicUrl(uniquePath);

  let previousPathDeleted: string | null = null;
  let cleanupWarning: string | undefined;

  const oldPath = extractStoragePath(previousUrl);
  if (oldPath && oldPath !== uniquePath) {
    const removal = await deleteSiteAsset(oldPath, supabase);
    if (removal.deleted) {
      previousPathDeleted = removal.path;
    } else if (removal.error) {
      cleanupWarning = `Uploaded new asset, but failed to delete old file (${oldPath}): ${removal.error}`;
    }
  }

  return {
    url: publicUrlData.publicUrl,
    path: uniquePath,
    previousPathDeleted,
    cleanupWarning,
  };
}

/**
 * Lists files inside a specific folder of the `site-assets` bucket.
 */
export async function listFolderAssets(
  folder: AssetFolder,
  client?: SupabaseClient<Database> | null
) {
  const supabase = resolveClient(client);
  const { data, error } = await supabase.storage
    .from(SITE_ASSETS_BUCKET)
    .list(folder, {
      limit: 100,
      sortBy: { column: 'created_at', order: 'desc' },
    });

  if (error) {
    throw new Error(`Failed to list assets in ${folder}/: ${error.message}`);
  }

  return (data ?? []).map((item) => {
    const path = `${folder}/${item.name}`;
    const { data: urlData } = supabase.storage
      .from(SITE_ASSETS_BUCKET)
      .getPublicUrl(path);
    return {
      name: item.name,
      path,
      publicUrl: urlData.publicUrl,
      createdAt: item.created_at,
      size: item.metadata?.size ?? null,
    };
  });
}

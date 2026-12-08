import imageCompression from 'browser-image-compression';
import type { SupabaseClient } from '@supabase/supabase-js';
import { DEMO_SERVICE_ORDERS } from '@/data/operationsDemoData';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { getSupabasePublicClient } from '@/lib/supabase/public';
import type { ServiceRow } from '@/types/database';
import type {
  OrderStatus,
  OrderType,
  PaymentMode,
  PaymentStatus,
  PrintSpecs,
  PublicOrderTrackResult,
} from '@/types/operations';

export const CUSTOMER_UPLOADS_BUCKET = 'customer-uploads';

export const MAX_CUSTOMER_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB (15728640 bytes)

export const ALLOWED_CUSTOMER_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const EXTENSION_MIME_MAP: Record<string, string> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

export function resolveCustomerMimeType(file: File): string {
  const normalizedType = file.type.trim().toLowerCase();
  if (ALLOWED_CUSTOMER_MIME_TYPES.has(normalizedType)) {
    return normalizedType;
  }
  if (!normalizedType) {
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    return EXTENSION_MIME_MAP[ext] ?? '';
  }
  return normalizedType;
}

export function validateCustomerFile(file: File): string | null {
  const mimeType = resolveCustomerMimeType(file);
  if (!ALLOWED_CUSTOMER_MIME_TYPES.has(mimeType)) {
    return `Unsupported file "${file.name}". Please upload only PDF, JPG, PNG, or WebP files.`;
  }
  if (file.size <= 0) {
    return `File "${file.name}" appears to be empty.`;
  }
  if (file.size > MAX_CUSTOMER_FILE_SIZE_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
    return `"${file.name}" is ${sizeMb} MB, which exceeds the 15 MB per-file upload limit.`;
  }
  return null;
}

const IMAGE_COMPRESSION_THRESHOLD_BYTES = 500 * 1024; // ~0.5 MB

/**
 * Compresses raw phone camera images client-side (<= ~0.5 MB, max 1800px) before
 * uploading directly to Supabase Storage, leaving PDFs and already-small files intact.
 */
export async function compressCustomerImageForUpload(file: File): Promise<File> {
  const mimeType = resolveCustomerMimeType(file);
  if (
    typeof window === 'undefined' ||
    mimeType === 'application/pdf' ||
    !mimeType.startsWith('image/') ||
    file.size <= IMAGE_COMPRESSION_THRESHOLD_BYTES
  ) {
    return file;
  }

  try {
    const compressedBlob = await imageCompression(file, {
      maxSizeMB: 0.5,
      maxWidthOrHeight: 1800,
      useWebWorker: true,
      preserveExif: false,
      fileType: mimeType,
    });

    if (compressedBlob.size > 0 && compressedBlob.size < file.size) {
      return new File([compressedBlob], file.name, {
        type: compressedBlob.type || mimeType,
        lastModified: Date.now(),
      });
    }
  } catch {
    // Fall back gracefully to the original validated image file
  }

  return file;
}

export interface PrintPricingRates {
  bwPerPage: number;
  colorPerPage: number;
  doubleSidedMultiplier: number;
  spiralBindingFee: number;
  laminationFee: number;
}

function untypedFrom(client: SupabaseClient, table: string) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (client as any).from(table);
}

function untypedRpc(
  client: SupabaseClient,
  fn: string,
  args: Record<string, unknown>
) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (client as any).rpc(fn, args);
}

function isMissingRelationError(err: { code?: string; message?: string } | null) {
  if (!err) return false;
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    (err.message ?? '').toLowerCase().includes('does not exist') ||
    (err.message ?? '').toLowerCase().includes('could not find the table')
  );
}

export function generateTrackingToken(prefix = 'NC'): string {
  const num = Math.floor(100 + Math.random() * 900);
  const suffix = Math.floor(10 + Math.random() * 89);
  return `${prefix}-${num}${suffix}`;
}

export function generatePickupCode(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export function extractPrintPricing(services: ServiceRow[]): PrintPricingRates {
  const printService = services.find(
    (s) =>
      s.action_route === '/print' ||
      s.category.toLowerCase().includes('print') ||
      s.name.toLowerCase().includes('print')
  );

  let bwPerPage = 2;
  let colorPerPage = 10;

  if (printService?.price_text) {
    const bwMatch = printService.price_text.match(/b&w\s*₹?\s*(\d+)/i);
    const colorMatch = printService.price_text.match(/color\s*₹?\s*(\d+)/i);
    if (bwMatch?.[1]) bwPerPage = Math.max(1, Number(bwMatch[1]));
    if (colorMatch?.[1]) colorPerPage = Math.max(2, Number(colorMatch[1]));
  }

  return {
    bwPerPage,
    colorPerPage,
    doubleSidedMultiplier: 0.85,
    spiralBindingFee: 30,
    laminationFee: 20,
  };
}

export async function uploadCustomerFiles(
  files: File[],
  folderPrefix: string
): Promise<{ paths: string[]; persisted: boolean }> {
  if (files.length === 0) return { paths: [], persisted: true };

  for (const file of files) {
    const validationError = validateCustomerFile(file);
    if (validationError) {
      throw new Error(validationError);
    }
  }

  const client = getSupabaseBrowserClient();
  if (!client) {
    return {
      paths: files.map((f) => `demo/${folderPrefix}/${f.name}`),
      persisted: false,
    };
  }

  const uploadedPaths: string[] = [];
  for (const rawFile of files) {
    const file = await compressCustomerImageForUpload(rawFile);
    const mimeType = resolveCustomerMimeType(file);
    const ext =
      mimeType === 'application/pdf'
        ? 'pdf'
        : file.name.split('.').pop()?.toLowerCase() || 'bin';
    const base =
      file.name
        .replace(/\.[^/.]+$/, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40) || 'file';
    const rand = Math.random().toString(36).slice(2, 8);
    const storagePath = `${folderPrefix}/${Date.now()}-${rand}-${base}.${ext}`;

    const { error } = await client.storage
      .from(CUSTOMER_UPLOADS_BUCKET)
      .upload(storagePath, file, {
        contentType: mimeType,
        upsert: false,
      });

    if (error) {
      throw new Error(`Upload failed for ${file.name}: ${error.message}`);
    }

    uploadedPaths.push(storagePath);
  }

  return { paths: uploadedPaths, persisted: true };
}

export interface CreateCustomerOrderInput {
  tracking_code: string;
  pickup_code?: string | null;
  order_type: OrderType;
  customer_name: string;
  customer_phone: string;
  service_name: string;
  amount: number;
  print_specs?: PrintSpecs;
  form_data?: Record<string, string>;
  file_urls: string[];
  operator_notes?: string;
}

export async function createCustomerOrder(
  input: CreateCustomerOrderInput
): Promise<{ persisted: boolean; trackingCode: string }> {
  const client = getSupabaseBrowserClient();
  if (!client) {
    return { persisted: false, trackingCode: input.tracking_code };
  }

  const payload = {
    tracking_code: input.tracking_code,
    pickup_code: input.pickup_code ?? null,
    order_type: input.order_type,
    customer_name: input.customer_name.trim(),
    customer_phone: input.customer_phone.trim(),
    service_name: input.service_name.trim(),
    status: 'pending' as OrderStatus,
    payment_status: 'unpaid' as PaymentStatus,
    payment_mode: 'pending' as PaymentMode,
    amount: Number(input.amount) || 0,
    print_specs: input.print_specs ?? {},
    form_data: input.form_data ?? {},
    file_urls: input.file_urls,
    file_purged: false,
    operator_notes: input.operator_notes ?? '',
  };

  // Public anon RLS permits INSERT only and blocks SELECT on service_orders
  const { error } = await untypedFrom(client, 'service_orders').insert(payload);

  if (error) {
    if (isMissingRelationError(error)) {
      return { persisted: false, trackingCode: input.tracking_code };
    }
    throw new Error(`Failed to submit order: ${error.message}`);
  }

  return { persisted: true, trackingCode: input.tracking_code };
}

export async function lookupPublicOrderStatus(
  token: string,
  phone: string = ''
): Promise<{
  order: PublicOrderTrackResult | null;
  source: 'supabase' | 'demo';
}> {
  const cleanToken = token.trim().toUpperCase();
  const cleanPhoneDigits = phone.replace(/\D/g, '');

  const client = getSupabasePublicClient();
  if (client) {
    const { data, error } = await untypedRpc(client, 'track_order_public', {
      p_token: cleanToken,
      p_phone: cleanPhoneDigits,
    });

    if (!error && Array.isArray(data) && data.length > 0) {
      const row = data[0] as PublicOrderTrackResult;
      return {
        order: { ...row, amount: Number(row.amount ?? 0) },
        source: 'supabase',
      };
    }
  }

  const demoMatch = DEMO_SERVICE_ORDERS.find((item) => {
    const tokenMatches =
      item.tracking_code.toUpperCase() === cleanToken ||
      (item.pickup_code && item.pickup_code.toUpperCase() === cleanToken);
    if (!tokenMatches) return false;
    if (item.order_type === 'drop') return true;
    const itemDigits = item.customer_phone.replace(/\D/g, '');
    return (
      cleanPhoneDigits.length >= 4 &&
      (itemDigits.slice(-10) === cleanPhoneDigits.slice(-10) ||
        itemDigits.slice(-4) === cleanPhoneDigits.slice(-4))
    );
  });

  if (!demoMatch) {
    return { order: null, source: client ? 'supabase' : 'demo' };
  }

  return {
    order: {
      tracking_code: demoMatch.tracking_code,
      pickup_code: demoMatch.pickup_code,
      order_type: demoMatch.order_type,
      customer_first_name: demoMatch.customer_name.split(/\s+/)[0] || 'Customer',
      service_name: demoMatch.service_name,
      status: demoMatch.status,
      payment_status: demoMatch.payment_status,
      amount: demoMatch.amount,
      operator_notes: demoMatch.operator_notes,
      file_purged: demoMatch.file_purged,
      created_at: demoMatch.created_at,
      updated_at: demoMatch.updated_at,
    },
    source: 'demo',
  };
}

import type { SupabaseClient } from '@supabase/supabase-js';
import {
  DEMO_LEDGER_ENTRIES,
  DEMO_SERVICE_ORDERS,
} from '@/data/operationsDemoData';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import type {
  LedgerEntryRow,
  OrderStatus,
  PaymentMode,
  PaymentStatus,
  PrintSpecs,
  ServiceOrderRow,
} from '@/types/operations';

export const CUSTOMER_UPLOADS_BUCKET = 'customer-uploads';

export interface OperationsLoadResult<T> {
  items: T[];
  source: 'supabase' | 'demo';
  schemaMissing: boolean;
}

function untypedFrom(client: SupabaseClient, table: string) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (client as any).from(table);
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

export async function getSignedCustomerFileUrl(
  pathOrUrl: string
): Promise<string> {
  if (
    !pathOrUrl ||
    pathOrUrl.startsWith('/') ||
    pathOrUrl.startsWith('http://') ||
    pathOrUrl.startsWith('https://') ||
    pathOrUrl.startsWith('demo/')
  ) {
    return pathOrUrl;
  }

  const client = getSupabaseBrowserClient();
  if (!client) return pathOrUrl;

  const { data, error } = await client.storage
    .from(CUSTOMER_UPLOADS_BUCKET)
    .createSignedUrl(pathOrUrl, 300);

  if (error || !data?.signedUrl) {
    throw new Error(error?.message || 'Unable to generate signed preview link.');
  }

  return data.signedUrl;
}

export async function fetchDailyOrders(): Promise<
  OperationsLoadResult<ServiceOrderRow>
> {
  const client = getSupabaseBrowserClient();
  if (!client) {
    return {
      items: DEMO_SERVICE_ORDERS,
      source: 'demo',
      schemaMissing: false,
    };
  }

  const { data, error } = await untypedFrom(client, 'service_orders')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) {
    return {
      items: DEMO_SERVICE_ORDERS,
      source: 'demo',
      schemaMissing: isMissingRelationError(error),
    };
  }

  if (!data || data.length === 0) {
    return {
      items: DEMO_SERVICE_ORDERS,
      source: 'demo',
      schemaMissing: false,
    };
  }

  return {
    items: (data as ServiceOrderRow[]).map((row) => ({
      ...row,
      amount: Number(row.amount ?? 0),
      print_specs: (row.print_specs ?? {}) as PrintSpecs,
      form_data: (row.form_data ?? {}) as Record<string, string>,
      file_urls: Array.isArray(row.file_urls) ? row.file_urls : [],
      file_purged: Boolean(row.file_purged),
    })),
    source: 'supabase',
    schemaMissing: false,
  };
}

export async function updateDailyOrder(
  id: string,
  patch: Partial<{
    status: OrderStatus;
    payment_status: PaymentStatus;
    payment_mode: PaymentMode;
    amount: number;
    operator_notes: string;
  }>
): Promise<{ persisted: boolean; error?: string }> {
  const client = getSupabaseBrowserClient();
  if (!client || id.startsWith('demo-')) {
    return { persisted: false };
  }

  const { error } = await untypedFrom(client, 'service_orders')
    .update(patch)
    .eq('id', id);

  if (error) {
    return { persisted: false, error: error.message };
  }
  return { persisted: true };
}

export async function fetchLedgerEntries(): Promise<
  OperationsLoadResult<LedgerEntryRow>
> {
  const client = getSupabaseBrowserClient();
  if (!client) {
    return {
      items: DEMO_LEDGER_ENTRIES,
      source: 'demo',
      schemaMissing: false,
    };
  }

  const { data, error } = await untypedFrom(client, 'ledger_entries')
    .select('*')
    .order('entry_date', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(200);

  if (error) {
    return {
      items: DEMO_LEDGER_ENTRIES,
      source: 'demo',
      schemaMissing: isMissingRelationError(error),
    };
  }

  if (!data || data.length === 0) {
    return {
      items: DEMO_LEDGER_ENTRIES,
      source: 'demo',
      schemaMissing: false,
    };
  }

  return {
    items: (data as LedgerEntryRow[]).map((row) => ({
      ...row,
      amount: Number(row.amount ?? 0),
    })),
    source: 'supabase',
    schemaMissing: false,
  };
}

export async function createLedgerEntry(
  input: Omit<LedgerEntryRow, 'id' | 'created_at'>
): Promise<{ row: LedgerEntryRow; persisted: boolean }> {
  const client = getSupabaseBrowserClient();
  const fallbackRow: LedgerEntryRow = {
    ...input,
    id: `demo-ledger-${Date.now()}`,
    created_at: new Date().toISOString(),
  };

  if (!client) {
    return { row: fallbackRow, persisted: false };
  }

  const { data, error } = await untypedFrom(client, 'ledger_entries')
    .insert(input)
    .select('*')
    .single();

  if (error || !data) {
    if (isMissingRelationError(error)) {
      return { row: fallbackRow, persisted: false };
    }
    throw new Error(error?.message || 'Failed to save ledger entry.');
  }

  return {
    row: { ...(data as LedgerEntryRow), amount: Number(data.amount ?? 0) },
    persisted: true,
  };
}

export async function deleteLedgerEntry(id: string): Promise<boolean> {
  const client = getSupabaseBrowserClient();
  if (!client || id.startsWith('demo-')) {
    return false;
  }

  const { error } = await untypedFrom(client, 'ledger_entries')
    .delete()
    .eq('id', id);

  if (error && !isMissingRelationError(error)) {
    throw new Error(error.message);
  }
  return !error;
}

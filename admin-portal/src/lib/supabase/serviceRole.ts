import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseUrl } from '@/lib/env';
import type { Database } from '@/types/database';

/**
 * Server-only Supabase admin client using SUPABASE_SERVICE_ROLE_KEY.
 * Strictly for backend cron jobs (/api/cron/cleanup, /api/cron/daily-report).
 * Never import in any 'use client' module.
 */
export function getSupabaseServiceRoleClient(): SupabaseClient<Database> | null {
  if (typeof window !== 'undefined') {
    throw new Error(
      'Security violation: getSupabaseServiceRoleClient must never run in the browser.'
    );
  }

  const url = getSupabaseUrl();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? '';

  if (
    !url ||
    !serviceKey ||
    serviceKey === 'your-supabase-service-role-key'
  ) {
    return null;
  }

  return createClient<Database>(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

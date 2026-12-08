import type { SupabaseClient, User } from '@supabase/supabase-js';
import { isAllowedAdminEmail } from '@/lib/env';
import type { Database } from '@/types/database';

export interface AdminVerifyResult {
  isAdmin: boolean;
  reason?: string;
}

/**
 * Verifies an authenticated Supabase user against both the optional email allowlist
 * and the database `public.admin_users` registry via `is_admin()` RPC.
 */
export async function verifyAdminAccess(
  supabase: SupabaseClient<Database>,
  user: User | null | undefined
): Promise<AdminVerifyResult> {
  if (!user) {
    return { isAdmin: false, reason: 'Not signed in.' };
  }

  if (!isAllowedAdminEmail(user.email)) {
    return {
      isAdmin: false,
      reason: 'This account is not listed in NEXT_PUBLIC_ADMIN_EMAILS.',
    };
  }

  const { data: rpcIsAdmin, error: rpcError } = await supabase.rpc('is_admin');

  if (!rpcError) {
    return rpcIsAdmin === true
      ? { isAdmin: true }
      : {
          isAdmin: false,
          reason:
            'This account is not registered in public.admin_users. Contact the shop owner.',
        };
  }

  const { data: row, error: rowError } = await supabase
    .from('admin_users')
    .select('user_id')
    .eq('user_id', user.id)
    .maybeSingle();

  if (!rowError && row?.user_id === user.id) {
    return { isAdmin: true };
  }

  return {
    isAdmin: false,
    reason: 'Unable to verify admin_users membership.',
  };
}

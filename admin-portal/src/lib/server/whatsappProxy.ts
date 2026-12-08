import type { SupabaseClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/env';
import { verifyAdminAccess } from '@/lib/supabase/adminAuth';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import type { Database } from '@/types/database';

export async function requireAdminSession(): Promise<
  | {
      authorized: true;
      userId: string;
      email: string | null;
      supabase: SupabaseClient<Database>;
    }
  | { authorized: false; response: NextResponse }
> {
  if (!isSupabaseConfigured()) {
    return {
      authorized: false,
      response: NextResponse.json(
        {
          connected: false,
          error:
            'Supabase is not configured. Add credentials to .env.local to authenticate admin requests.',
        },
        { status: 503 }
      ),
    };
  }

  const supabase = await getSupabaseServerClient();
  if (!supabase) {
    return {
      authorized: false,
      response: NextResponse.json(
        { connected: false, error: 'Supabase client unavailable.' },
        { status: 503 }
      ),
    };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const adminCheck = await verifyAdminAccess(supabase, user);
  if (!user || !adminCheck.isAdmin) {
    return {
      authorized: false,
      response: NextResponse.json(
        {
          connected: false,
          error: adminCheck.reason || 'Unauthorized admin session.',
        },
        { status: user ? 403 : 401 }
      ),
    };
  }

  return {
    authorized: true,
    userId: user.id,
    email: user.email ?? null,
    supabase,
  };
}

/**
 * Server-only internal request helper targeting the standalone whatsapp-service.
 * Used both by authenticated admin proxy routes and cron jobs (e.g. daily closing report).
 */
export async function callWhatsAppServiceInternal(
  endpointPath: string,
  init: { method: 'GET' | 'POST'; body?: Record<string, unknown> }
): Promise<{
  ok: boolean;
  status: number;
  serviceOffline?: boolean;
  skipped?: boolean;
  payload: Record<string, unknown>;
  error?: string;
}> {
  const serviceBaseUrl = process.env.WHATSAPP_SERVICE_URL?.trim().replace(
    /\/+$/,
    ''
  );
  const internalSecret = process.env.WHATSAPP_INTERNAL_SECRET?.trim() ?? '';
  const tenantId = process.env.WHATSAPP_TENANT_ID?.trim() || 'default-shop';

  if (!serviceBaseUrl || !internalSecret) {
    return {
      ok: false,
      status: 503,
      serviceOffline: true,
      skipped: true,
      payload: {
        connected: false,
        serviceOffline: true,
        error:
          'WHATSAPP_SERVICE_URL or WHATSAPP_INTERNAL_SECRET is not configured on the server.',
      },
      error:
        'WHATSAPP_SERVICE_URL or WHATSAPP_INTERNAL_SECRET is not configured on the server.',
    };
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);

    const upstream = await fetch(`${serviceBaseUrl}${endpointPath}`, {
      method: init.method,
      headers: {
        'Content-Type': 'application/json',
        'x-internal-secret': internalSecret,
        'x-tenant-id': tenantId,
      },
      body: init.body ? JSON.stringify(init.body) : undefined,
      signal: controller.signal,
      cache: 'no-store',
    });

    clearTimeout(timeout);

    const payload = (await upstream.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;
    return {
      ok: upstream.ok,
      status: upstream.status,
      payload,
      error:
        typeof payload.error === 'string'
          ? payload.error
          : upstream.ok
            ? undefined
            : `WhatsApp service returned HTTP ${upstream.status}.`,
    };
  } catch (err) {
    const message =
      err instanceof Error
        ? `WhatsApp service unreachable: ${err.message}`
        : 'WhatsApp service unreachable.';
    return {
      ok: false,
      status: 502,
      serviceOffline: true,
      payload: {
        connected: false,
        serviceOffline: true,
        error: message,
      },
      error: message,
    };
  }
}

export async function forwardToWhatsAppService(
  endpointPath: string,
  init: { method: 'GET' | 'POST'; body?: Record<string, unknown> }
): Promise<NextResponse> {
  const authCheck = await requireAdminSession();
  if (!authCheck.authorized) {
    return authCheck.response;
  }

  const res = await callWhatsAppServiceInternal(endpointPath, init);
  return NextResponse.json(res.payload, { status: res.status });
}

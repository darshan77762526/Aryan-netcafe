import { NextResponse, type NextRequest } from 'next/server';
import { getSupabasePublicClient } from '@/lib/supabase/public';

const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const RATE_LIMIT_MAX_REQUESTS = 10;
const TOKEN_DEDUP_WINDOW_MS = 5 * 60 * 1000; // 5 minutes

const ALLOWED_ORDER_TYPES = new Set(['print', 'drop', 'apply', 'service']);
const TOKEN_ID_REGEX = /^[A-Z]{2,6}-\d{3,10}$/;
const PICKUP_CODE_REGEX = /^\d{4}$/;

interface RateBucket {
  count: number;
  resetAt: number;
}

const ipRateBuckets = new Map<string, RateBucket>();
const recentNotifiedTokens = new Map<string, number>();

interface NewOrderNotifyBody {
  token_id?: unknown;
  trackingCode?: unknown;
  pickup_code?: unknown;
  pickupCode?: unknown;
  order_type?: unknown;
  orderType?: unknown;
  customer_name?: unknown;
  customerName?: unknown;
  customer_phone?: unknown;
  customerPhone?: unknown;
  service_name?: unknown;
  serviceName?: unknown;
  amount?: unknown;
}

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp.slice(0, 64);
  return 'unknown';
}

function consumeRateLimit(ip: string): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();

  if (ipRateBuckets.size > 5000) {
    for (const [key, entry] of ipRateBuckets) {
      if (entry.resetAt <= now) {
        ipRateBuckets.delete(key);
      }
    }
  }

  const current = ipRateBuckets.get(ip);
  if (!current || current.resetAt <= now) {
    ipRateBuckets.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (current.count >= RATE_LIMIT_MAX_REQUESTS) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((current.resetAt - now) / 1000)
    );
    return { allowed: false, retryAfterSeconds };
  }

  current.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function sanitizePhone(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[^0-9+\-() ]/g, '').trim().slice(0, 20);
}

function pruneNotifiedTokens(now: number) {
  if (recentNotifiedTokens.size > 2000) {
    for (const [token, expiresAt] of recentNotifiedTokens) {
      if (expiresAt <= now) {
        recentNotifiedTokens.delete(token);
      }
    }
  }
}

export async function POST(request: NextRequest) {
  try {
    const clientIp = getClientIp(request);
    const rate = consumeRateLimit(clientIp);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          ok: false,
          error: 'Too many order alert requests. Please wait before trying again.',
        },
        {
          status: 429,
          headers: { 'Retry-After': String(rate.retryAfterSeconds) },
        }
      );
    }

    const rawBody = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
      return NextResponse.json(
        { ok: false, error: 'Invalid JSON request body.' },
        { status: 400 }
      );
    }

    const body = rawBody as NewOrderNotifyBody;
    const tokenId = sanitizeText(body.token_id ?? body.trackingCode, 24).toUpperCase();
    const orderType = sanitizeText(body.order_type ?? body.orderType, 20).toLowerCase();
    const customerName = sanitizeText(body.customer_name ?? body.customerName, 80);
    const customerPhone = sanitizePhone(body.customer_phone ?? body.customerPhone);
    const serviceName =
      sanitizeText(body.service_name ?? body.serviceName, 120) || 'Counter Request';
    const pickupCode = sanitizeText(body.pickup_code ?? body.pickupCode, 8);

    if (!TOKEN_ID_REGEX.test(tokenId)) {
      return NextResponse.json(
        { ok: false, error: 'Valid token_id format (e.g. NC-10421) is required.' },
        { status: 400 }
      );
    }

    if (!ALLOWED_ORDER_TYPES.has(orderType)) {
      return NextResponse.json(
        { ok: false, error: 'Invalid order_type.' },
        { status: 400 }
      );
    }

    if (!customerName) {
      return NextResponse.json(
        { ok: false, error: 'customerName is required.' },
        { status: 400 }
      );
    }

    if (pickupCode && !PICKUP_CODE_REGEX.test(pickupCode)) {
      return NextResponse.json(
        { ok: false, error: 'Invalid pickup_code format.' },
        { status: 400 }
      );
    }

    const rawAmount = body.amount === undefined ? 0 : Number(body.amount);
    if (!Number.isFinite(rawAmount) || rawAmount < 0 || rawAmount > 100000) {
      return NextResponse.json(
        { ok: false, error: 'Invalid amount value.' },
        { status: 400 }
      );
    }

    // Verify order existence & recency (<= 5 min) via read-only Supabase RPC
    // before forwarding to the admin-portal push notification bridge.
    const supabase = getSupabasePublicClient();
    if (!supabase) {
      return NextResponse.json({
        ok: true,
        notified: false,
        skipped: true,
        warning: 'Supabase not configured; order alert skipped.',
      });
    }

    const { data: verifiedRows, error: verifyError } = await supabase.rpc(
      'verify_recent_order_for_notify',
      {
        p_token: tokenId,
        p_order_type: orderType,
      }
    );

    if (
      verifyError ||
      !Array.isArray(verifiedRows) ||
      verifiedRows.length === 0
    ) {
      return NextResponse.json(
        {
          ok: false,
          error:
            'Order token could not be verified within the 5-minute notification window.',
        },
        { status: 403 }
      );
    }

    const now = Date.now();
    pruneNotifiedTokens(now);
    const existingExpiry = recentNotifiedTokens.get(tokenId);
    if (existingExpiry && existingExpiry > now) {
      return NextResponse.json({
        ok: true,
        notified: false,
        skipped: true,
        duplicate: true,
      });
    }

    const adminPortalUrl =
      process.env.ADMIN_PORTAL_URL?.trim().replace(/\/+$/, '') || '';
    const internalNotifySecret =
      process.env.INTERNAL_NOTIFY_SECRET?.trim() || '';

    if (!adminPortalUrl || !internalNotifySecret) {
      return NextResponse.json({
        ok: true,
        notified: false,
        skipped: true,
        warning: 'ADMIN_PORTAL_URL or INTERNAL_NOTIFY_SECRET is not configured.',
      });
    }

    recentNotifiedTokens.set(tokenId, now + TOKEN_DEDUP_WINDOW_MS);

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);

      const bridgeRes = await fetch(
        `${adminPortalUrl}/api/internal/notify-order`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-internal-notify-secret': internalNotifySecret,
          },
          body: JSON.stringify({
            token_id: tokenId,
            order_type: orderType,
            pickup_code: pickupCode || undefined,
            customer_name: customerName,
            customer_phone: customerPhone || undefined,
            service_name: serviceName,
            amount: rawAmount,
          }),
          signal: controller.signal,
          cache: 'no-store',
        }
      );

      clearTimeout(timeout);
      const bridgeData = (await bridgeRes.json().catch(() => ({}))) as {
        notified?: boolean;
        error?: string;
      };

      return NextResponse.json({
        ok: true,
        notified: Boolean(bridgeRes.ok && bridgeData.notified),
        skipped: !bridgeRes.ok,
        warning: bridgeRes.ok ? undefined : bridgeData.error,
      });
    } catch (bridgeError) {
      return NextResponse.json({
        ok: true,
        notified: false,
        skipped: true,
        warning:
          bridgeError instanceof Error
            ? bridgeError.message
            : 'Admin notification bridge unreachable.',
      });
    }
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error ? error.message : 'Notification failed.',
      },
      { status: 500 }
    );
  }
}

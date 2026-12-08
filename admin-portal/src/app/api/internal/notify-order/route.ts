import { timingSafeEqual } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';
import { sendWebPushToAdmins } from '@/lib/server/webPush';
import { getSupabaseServiceRoleClient } from '@/lib/supabase/serviceRole';

interface VerifiedOrderRow {
  tracking_code: string;
  pickup_code: string | null;
  order_type: string;
  customer_name: string;
  service_name: string;
  amount: number;
  created_at: string;
}

function untypedFrom(client: SupabaseClient, table: string) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (client as any).from(table);
}

function constantTimeMatch(provided: string, expected: string): boolean {
  if (!provided || !expected) return false;
  const bufA = Buffer.from(provided);
  const bufB = Buffer.from(expected);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export async function POST(request: NextRequest) {
  const expectedSecret = process.env.INTERNAL_NOTIFY_SECRET?.trim() ?? '';
  const providedSecret =
    request.headers.get('x-internal-notify-secret')?.trim() ?? '';

  if (!constantTimeMatch(providedSecret, expectedSecret)) {
    return NextResponse.json(
      { ok: false, error: 'Unauthorized internal notification request.' },
      { status: 401 }
    );
  }

  const body = (await request.json().catch(() => null)) as {
    token_id?: unknown;
    order_type?: unknown;
  } | null;

  const tokenId =
    typeof body?.token_id === 'string'
      ? body.token_id.trim().toUpperCase()
      : '';
  const orderType =
    typeof body?.order_type === 'string'
      ? body.order_type.trim().toLowerCase()
      : '';

  if (!tokenId) {
    return NextResponse.json(
      { ok: false, error: 'token_id is required.' },
      { status: 400 }
    );
  }

  const supabase = getSupabaseServiceRoleClient();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: 'SUPABASE_SERVICE_ROLE_KEY is not configured.' },
      { status: 503 }
    );
  }

  const fiveMinutesAgoIso = new Date(Date.now() - 5 * 60 * 1000).toISOString();

  let query = untypedFrom(supabase, 'service_orders')
    .select(
      'tracking_code, pickup_code, order_type, customer_name, service_name, amount, created_at'
    )
    .ilike('tracking_code', tokenId)
    .gte('created_at', fiveMinutesAgoIso)
    .limit(1);

  if (orderType) {
    query = query.eq('order_type', orderType);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500 }
    );
  }

  const rows = (data ?? []) as VerifiedOrderRow[];
  const order = rows[0];
  if (!order) {
    return NextResponse.json(
      {
        ok: false,
        error: 'Order token not found within the 5-minute window.',
      },
      { status: 403 }
    );
  }

  const amountNum = Number(order.amount ?? 0);
  const typeLabel = order.order_type.toUpperCase();
  const codeText = order.pickup_code
    ? `${order.pickup_code} (${order.tracking_code})`
    : order.tracking_code;

  const title = `New ${typeLabel} Order • ${codeText}`;
  const detailsParts = [
    order.customer_name,
    order.service_name || typeLabel,
    amountNum > 0 ? `₹${amountNum.toFixed(0)}` : null,
  ].filter(Boolean);

  const pushResult = await sendWebPushToAdmins({
    title,
    body: detailsParts.join(' • '),
    url: '/?tab=queue',
    tag: `order-${order.tracking_code}`,
  });

  return NextResponse.json({
    ok: true,
    notified: pushResult.sentCount > 0,
    push: pushResult,
  });
}

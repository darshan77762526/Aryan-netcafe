import { NextResponse, type NextRequest } from 'next/server';
import { requireAdminSession } from '@/lib/server/whatsappProxy';

interface SubscribeBody {
  subscription?: {
    endpoint?: unknown;
    keys?: {
      p256dh?: unknown;
      auth?: unknown;
    };
  };
  device_label?: unknown;
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminSession();
  if (!auth.authorized) {
    return auth.response;
  }

  const body = (await request.json().catch(() => null)) as SubscribeBody | null;
  const endpoint =
    typeof body?.subscription?.endpoint === 'string'
      ? body.subscription.endpoint.trim()
      : '';
  const p256dh =
    typeof body?.subscription?.keys?.p256dh === 'string'
      ? body.subscription.keys.p256dh.trim()
      : '';
  const authKey =
    typeof body?.subscription?.keys?.auth === 'string'
      ? body.subscription.keys.auth.trim()
      : '';
  const deviceLabel =
    typeof body?.device_label === 'string'
      ? body.device_label.trim().slice(0, 80)
      : null;

  if (!endpoint || !p256dh || !authKey) {
    return NextResponse.json(
      {
        ok: false,
        error: 'Valid PushSubscription (endpoint, keys.p256dh, keys.auth) is required.',
      },
      { status: 400 }
    );
  }

  try {
    const parsedUrl = new URL(endpoint);
    if (parsedUrl.protocol !== 'https:') {
      return NextResponse.json(
        { ok: false, error: 'Push endpoint must use HTTPS.' },
        { status: 400 }
      );
    }
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Malformed push endpoint URL.' },
      { status: 400 }
    );
  }

  const nowIso = new Date().toISOString();
  const { data, error } = await auth.supabase
    .from('admin_push_subscriptions')
    .upsert(
      {
        user_id: auth.userId,
        endpoint,
        p256dh,
        auth: authKey,
        device_label: deviceLabel || 'Admin Browser',
        last_seen_at: nowIso,
      },
      { onConflict: 'endpoint' }
    )
    .select('id, endpoint, device_label, created_at, last_seen_at')
    .single();

  if (error) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, subscription: data });
}

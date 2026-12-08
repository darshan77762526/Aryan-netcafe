import { NextResponse } from 'next/server';
import { isWebPushConfigured } from '@/lib/server/webPush';
import { requireAdminSession } from '@/lib/server/whatsappProxy';

export async function GET() {
  const auth = await requireAdminSession();
  if (!auth.authorized) {
    return auth.response;
  }

  const { data, error } = await auth.supabase
    .from('admin_push_subscriptions')
    .select('id, user_id, endpoint, device_label, created_at, last_seen_at')
    .order('last_seen_at', { ascending: false });

  if (error) {
    return NextResponse.json(
      { ok: false, configured: isWebPushConfigured(), error: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    configured: isWebPushConfigured(),
    items: data ?? [],
  });
}

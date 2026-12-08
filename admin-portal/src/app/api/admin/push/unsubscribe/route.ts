import { NextResponse, type NextRequest } from 'next/server';
import { requireAdminSession } from '@/lib/server/whatsappProxy';

export async function DELETE(request: NextRequest) {
  const auth = await requireAdminSession();
  if (!auth.authorized) {
    return auth.response;
  }

  const body = (await request.json().catch(() => ({}))) as {
    id?: unknown;
    endpoint?: unknown;
  };

  const id =
    (typeof body.id === 'string' && body.id.trim()) ||
    request.nextUrl.searchParams.get('id')?.trim() ||
    '';
  const endpoint =
    (typeof body.endpoint === 'string' && body.endpoint.trim()) ||
    request.nextUrl.searchParams.get('endpoint')?.trim() ||
    '';

  if (!id && !endpoint) {
    return NextResponse.json(
      { ok: false, error: 'Either subscription id or endpoint is required.' },
      { status: 400 }
    );
  }

  let query = auth.supabase.from('admin_push_subscriptions').delete();
  if (id) {
    query = query.eq('id', id);
  } else {
    query = query.eq('endpoint', endpoint);
  }

  const { error } = await query;
  if (error) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}

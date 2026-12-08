import { NextResponse, type NextRequest } from 'next/server';
import { lookupPublicOrderStatus } from '@/lib/supabase/operations';

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      token?: string;
      phone?: string;
    };

    const token = String(body.token ?? '').trim();
    const phone = String(body.phone ?? '').trim();

    if (!token) {
      return NextResponse.json(
        { ok: false, order: null, error: 'Tracking token is required.' },
        { status: 400 }
      );
    }

    const result = await lookupPublicOrderStatus(token, phone);
    return NextResponse.json({
      ok: true,
      order: result.order,
      source: result.source,
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        order: null,
        error:
          error instanceof Error ? error.message : 'Order lookup failed.',
      },
      { status: 500 }
    );
  }
}

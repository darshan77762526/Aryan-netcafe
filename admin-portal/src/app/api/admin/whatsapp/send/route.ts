import { NextResponse, type NextRequest } from 'next/server';
import { forwardToWhatsAppService } from '@/lib/server/whatsappProxy';

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as {
    phone?: string;
    text?: string;
  };

  if (!body.phone || !body.text) {
    return NextResponse.json(
      { ok: false, error: 'phone and text are required.' },
      { status: 400 }
    );
  }

  return forwardToWhatsAppService('/api/whatsapp/send', {
    method: 'POST',
    body: {
      phone: String(body.phone),
      text: String(body.text),
    },
  });
}

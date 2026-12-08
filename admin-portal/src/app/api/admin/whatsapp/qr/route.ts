import { forwardToWhatsAppService } from '@/lib/server/whatsappProxy';

export async function GET() {
  return forwardToWhatsAppService('/api/whatsapp/qr', { method: 'GET' });
}

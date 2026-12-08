import { forwardToWhatsAppService } from '@/lib/server/whatsappProxy';

export async function GET() {
  return forwardToWhatsAppService('/api/whatsapp/status', { method: 'GET' });
}

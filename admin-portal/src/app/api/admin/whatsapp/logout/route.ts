import { forwardToWhatsAppService } from '@/lib/server/whatsappProxy';

export async function POST() {
  return forwardToWhatsAppService('/api/whatsapp/logout', { method: 'POST' });
}

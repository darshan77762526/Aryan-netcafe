import { timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import {
  logoutSession,
  qrs,
  sendWhatsAppMessage,
  sessions,
  startSession,
} from '../services/whatsapp.js';

const router = Router();

function verifySecret(provided, expected) {
  if (!provided || !expected) return false;
  const bufA = Buffer.from(provided);
  const bufB = Buffer.from(expected);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

router.use((req, res, next) => {
  const expectedSecret = process.env.WHATSAPP_INTERNAL_SECRET?.trim() || '';
  const providedSecret = String(req.headers['x-internal-secret'] || '').trim();

  if (!verifySecret(providedSecret, expectedSecret)) {
    return res.status(401).json({ error: 'Unauthorized internal request.' });
  }

  const rawTenant = String(req.headers['x-tenant-id'] || 'default-shop').trim();
  const safeTenant =
    rawTenant.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 100) || 'default-shop';

  req.tenantId = safeTenant;
  return next();
});

router.get('/status', async (req, res) => {
  try {
    const tenantId = req.tenantId;
    if (!sessions.has(tenantId)) {
      await startSession(tenantId);
    }
    const sock = sessions.get(tenantId);
    return res.json({
      connected: Boolean(sock?.user),
      user: sock?.user ?? null,
    });
  } catch (err) {
    return res.status(500).json({
      connected: false,
      error: err.message || 'Failed to check status.',
    });
  }
});

router.get('/qr', async (req, res) => {
  try {
    const tenantId = req.tenantId;
    if (!sessions.has(tenantId)) {
      await startSession(tenantId);
    }
    const sock = sessions.get(tenantId);
    const connected = Boolean(sock?.user);
    return res.json({
      connected,
      user: sock?.user ?? null,
      qr: connected ? null : qrs.get(tenantId) ?? null,
    });
  } catch (err) {
    return res.status(500).json({
      connected: false,
      qr: null,
      error: err.message || 'Failed to generate QR.',
    });
  }
});

router.post('/logout', async (req, res) => {
  try {
    await logoutSession(req.tenantId);
    return res.json({ ok: true, connected: false });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err.message || 'Failed to log out session.',
    });
  }
});

router.post('/send', async (req, res) => {
  try {
    const { phone, text } = req.body || {};
    if (!phone || !text) {
      return res
        .status(400)
        .json({ ok: false, error: 'phone and text are required.' });
    }
    const result = await sendWhatsAppMessage(req.tenantId, phone, text);
    return res.json({ ok: true, ...result });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      ok: false,
      error: err.message || 'Failed to send WhatsApp message.',
    });
  }
});

export default router;

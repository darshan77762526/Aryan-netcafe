import makeWASocket, {
  BufferJSON,
  DisconnectReason,
  fetchLatestBaileysVersion,
  initAuthCreds,
  proto,
} from '@whiskeysockets/baileys';
import { Pool } from 'pg';
import pino from 'pino';
import QRCode from 'qrcode';

const SAVE_THROTTLE_MS = 2000;
const RECONNECT_DELAY_MS = 3000;
const MESSAGE_QUEUE_DELAY_MS = 3000;

let pool = null;

function getPool() {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL?.trim();
    if (!connectionString) {
      throw new Error('DATABASE_URL environment variable is not configured.');
    }
    const lowerUrl = connectionString.toLowerCase();
    const isLocal =
      lowerUrl.includes('localhost') || lowerUrl.includes('127.0.0.1');
    const useSsl =
      process.env.DB_SSL === 'true' ||
      lowerUrl.includes('sslmode=require') ||
      lowerUrl.includes('supabase.com') ||
      lowerUrl.includes('supabase.co') ||
      (!isLocal && process.env.DB_SSL !== 'false');

    pool = new Pool({
      connectionString,
      ssl: useSsl ? { rejectUnauthorized: false } : false,
    });
  }
  return pool;
}

export async function checkDatabaseHealth() {
  if (!process.env.DATABASE_URL?.trim()) {
    return { connected: false, error: 'DATABASE_URL not configured.' };
  }
  try {
    const db = getPool();
    await db.query('SELECT 1');
    return { connected: true };
  } catch (err) {
    return {
      connected: false,
      error: err instanceof Error ? err.message : 'Database connectivity check failed.',
    };
  }
}

// Per-tenant in-memory state
export const sessions = new Map();
export const qrs = new Map();
const starting = new Map();
const pendingSaves = new Map();
const loggedOutTenants = new Set();
const messageQueues = new Map();
const lastSentAt = new Map();

function cancelPendingSave(tenantId) {
  const timer = pendingSaves.get(tenantId);
  if (timer) {
    clearTimeout(timer);
    pendingSaves.delete(tenantId);
  }
}

async function deleteSessionRecord(tenantId) {
  const db = getPool();
  await db.query('DELETE FROM whatsapp_sessions WHERE tenant_id = $1', [
    tenantId,
  ]);
}

async function createPostgresAuthState(tenantId) {
  const db = getPool();
  const res = await db.query(
    'SELECT session_data FROM whatsapp_sessions WHERE tenant_id = $1',
    [tenantId]
  );

  let stored = {
    creds: initAuthCreds(),
    keys: {},
  };

  if (res.rows[0]?.session_data) {
    const revived = JSON.parse(
      JSON.stringify(res.rows[0].session_data),
      BufferJSON.reviver
    );
    stored = {
      creds: revived.creds || initAuthCreds(),
      keys: revived.keys || {},
    };
  }

  const persistNow = async () => {
    if (loggedOutTenants.has(tenantId)) return;
    const serialized = JSON.stringify(
      { creds: stored.creds, keys: stored.keys },
      BufferJSON.replacer
    );
    await db.query(
      `INSERT INTO whatsapp_sessions (tenant_id, session_data, updated_at)
       VALUES ($1, $2::jsonb, NOW())
       ON CONFLICT (tenant_id) DO UPDATE SET
         session_data = EXCLUDED.session_data,
         updated_at = NOW()`,
      [tenantId, serialized]
    );
  };

  const scheduleSave = () => {
    if (loggedOutTenants.has(tenantId)) return;
    if (pendingSaves.has(tenantId)) return;

    const timer = setTimeout(async () => {
      pendingSaves.delete(tenantId);
      if (loggedOutTenants.has(tenantId)) return;
      try {
        await persistNow();
      } catch (err) {
        console.error(`[whatsapp:${tenantId}] Failed saving auth state:`, err);
      }
    }, SAVE_THROTTLE_MS);

    pendingSaves.set(tenantId, timer);
  };

  const state = {
    creds: stored.creds,
    keys: {
      get: async (type, ids) => {
        const result = {};
        const bucket = stored.keys[type] || {};
        for (const id of ids) {
          let value = bucket[id];
          if (type === 'app-state-sync-key' && value) {
            value = proto.Message.AppStateSyncKeyData.fromObject(value);
          }
          if (value !== undefined) {
            result[id] = value;
          }
        }
        return result;
      },
      set: async (data) => {
        for (const category of Object.keys(data)) {
          if (!stored.keys[category]) {
            stored.keys[category] = {};
          }
          for (const id of Object.keys(data[category])) {
            const value = data[category][id];
            if (value) {
              stored.keys[category][id] = value;
            } else {
              delete stored.keys[category][id];
            }
          }
        }
        scheduleSave();
      },
    },
  };

  return { state, scheduleSave };
}

export async function startSession(tenantId) {
  if (sessions.has(tenantId)) {
    return sessions.get(tenantId);
  }
  if (starting.has(tenantId)) {
    return starting.get(tenantId);
  }

  const startupPromise = (async () => {
    loggedOutTenants.delete(tenantId);
    const { state, scheduleSave } = await createPostgresAuthState(tenantId);

    let version;
    try {
      const latest = await fetchLatestBaileysVersion();
      version = latest.version;
    } catch {
      version = undefined;
    }

    const sock = makeWASocket({
      version,
      auth: state,
      logger: pino({ level: 'silent' }),
      printQRInTerminal: false,
      syncFullHistory: false,
      browser: ['NetCafe Portal', 'Chrome', '1.0.0'],
    });

    sessions.set(tenantId, sock);

    sock.ev.on('creds.update', () => {
      scheduleSave();
    });

    sock.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        try {
          const qrDataUrl = await QRCode.toDataURL(qr);
          qrs.set(tenantId, qrDataUrl);
        } catch (err) {
          console.error(`[whatsapp:${tenantId}] QR generation error:`, err);
        }
      }

      if (connection === 'open') {
        qrs.delete(tenantId);
      }

      if (connection === 'close') {
        const statusCode = lastDisconnect?.error?.output?.statusCode;
        const isPermanentLogout =
          loggedOutTenants.has(tenantId) ||
          statusCode === DisconnectReason.loggedOut;

        sessions.delete(tenantId);

        if (isPermanentLogout) {
          cancelPendingSave(tenantId);
          qrs.delete(tenantId);
          try {
            await deleteSessionRecord(tenantId);
          } catch (err) {
            console.error(
              `[whatsapp:${tenantId}] Failed cleaning logged-out session:`,
              err
            );
          }
        } else {
          setTimeout(() => {
            startSession(tenantId).catch((err) => {
              console.error(
                `[whatsapp:${tenantId}] Reconnect failed:`,
                err.message
              );
            });
          }, RECONNECT_DELAY_MS);
        }
      }
    });

    return sock;
  })();

  starting.set(tenantId, startupPromise);
  try {
    return await startupPromise;
  } finally {
    starting.delete(tenantId);
  }
}

export async function bootSavedSessions() {
  if (!process.env.DATABASE_URL?.trim()) {
    console.warn(
      '[whatsapp] DATABASE_URL not configured — skipping bootSavedSessions.'
    );
    return;
  }

  try {
    const db = getPool();
    const res = await db.query('SELECT tenant_id FROM whatsapp_sessions');
    for (const row of res.rows) {
      startSession(row.tenant_id).catch((err) => {
        console.error(
          `[whatsapp:${row.tenant_id}] Boot session failed:`,
          err.message
        );
      });
    }
    console.log(
      `[whatsapp] Booted ${res.rows.length} saved tenant session(s).`
    );
  } catch (err) {
    console.error('[whatsapp] Error booting saved sessions:', err.message);
  }
}

export async function logoutSession(tenantId) {
  loggedOutTenants.add(tenantId);
  cancelPendingSave(tenantId);
  qrs.delete(tenantId);

  const sock = sessions.get(tenantId);
  sessions.delete(tenantId);

  if (sock) {
    try {
      await sock.logout();
    } catch {
      // Socket may already be closed
    }
    try {
      sock.end(undefined);
    } catch {
      // Ignore cleanup errors
    }
  }

  await deleteSessionRecord(tenantId);
}

export function normalizeWhatsAppJid(phoneRaw) {
  let digits = String(phoneRaw || '').replace(/\D/g, '');
  if (!digits) {
    throw new Error('Recipient phone number is empty.');
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  if (digits.length === 10) {
    digits = `91${digits}`;
  }
  if (digits.length < 11 || digits.length > 15) {
    throw new Error(`Invalid WhatsApp phone number format: "${phoneRaw}"`);
  }
  return `${digits}@s.whatsapp.net`;
}

function enqueueTenantSend(tenantId, task) {
  const prev = messageQueues.get(tenantId) || Promise.resolve();
  const next = prev
    .catch(() => undefined)
    .then(async () => {
      const last = lastSentAt.get(tenantId) || 0;
      const elapsed = Date.now() - last;
      if (last > 0 && elapsed < MESSAGE_QUEUE_DELAY_MS) {
        await new Promise((r) =>
          setTimeout(r, MESSAGE_QUEUE_DELAY_MS - elapsed)
        );
      }
      const result = await task();
      lastSentAt.set(tenantId, Date.now());
      return result;
    });

  messageQueues.set(tenantId, next);
  return next;
}

export async function sendWhatsAppMessage(tenantId, phoneRaw, text) {
  const sock = sessions.get(tenantId);
  if (!sock || !sock.user) {
    const err = new Error(
      `WhatsApp session is not connected for tenant "${tenantId}". Scan QR in /admin first.`
    );
    err.statusCode = 409;
    throw err;
  }

  const jid = normalizeWhatsAppJid(phoneRaw);

  return enqueueTenantSend(tenantId, async () => {
    const activeSock = sessions.get(tenantId);
    if (!activeSock || !activeSock.user) {
      const err = new Error('WhatsApp disconnected before message dispatch.');
      err.statusCode = 409;
      throw err;
    }

    const check = await activeSock.onWhatsApp(jid);
    const match = Array.isArray(check)
      ? check.find((entry) => entry?.exists)
      : null;

    if (!match?.jid) {
      const err = new Error(
        `Number "${phoneRaw}" is not registered on WhatsApp.`
      );
      err.statusCode = 400;
      throw err;
    }

    const sent = await activeSock.sendMessage(match.jid, {
      text: String(text || '').trim(),
    });
    return {
      messageId: sent?.key?.id ?? null,
      jid: match.jid,
    };
  });
}

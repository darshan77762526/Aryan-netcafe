import cors from 'cors';
import 'dotenv/config';
import express from 'express';
import whatsappRoutes from './routes/whatsapp.js';
import {
  bootSavedSessions,
  checkDatabaseHealth,
  sessions,
} from './services/whatsapp.js';

const app = express();
const port = Number(process.env.PORT || 4000);
const isProduction = process.env.NODE_ENV === 'production';

// If ADMIN_ORIGIN is set, ONLY those comma-separated origins are allowed.
// In production, never fall back to wildcard CORS when unset.
const adminOriginRaw = process.env.ADMIN_ORIGIN?.trim() || '';
const fallbackOriginRaw = process.env.ALLOWED_ORIGINS?.trim() || '';
const allowedOrigins = (adminOriginRaw || fallbackOriginRaw)
  .split(',')
  .map((s) => s.trim().replace(/\/+$/, ''))
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) {
        return callback(null, true);
      }

      const normalized = origin.trim().replace(/\/+$/, '');
      if (allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }

      if (!isProduction && allowedOrigins.length === 0) {
        return callback(null, true);
      }

      return callback(new Error('Origin not allowed by CORS policy.'));
    },
    credentials: true,
  })
);

app.use((err, _req, res, next) => {
  if (err && err.message === 'Origin not allowed by CORS policy.') {
    return res.status(403).json({ ok: false, error: err.message });
  }
  return next(err);
});

app.use(express.json({ limit: '1mb' }));

app.get('/health', async (_req, res) => {
  const dbHealth = await checkDatabaseHealth();
  if (!dbHealth.connected) {
    return res.status(503).json({
      ok: false,
      db: 'disconnected',
      activeSessions: sessions.size,
      error: dbHealth.error,
    });
  }

  return res.json({
    ok: true,
    db: 'connected',
    activeSessions: sessions.size,
  });
});

app.use('/api/whatsapp', whatsappRoutes);

app.listen(port, () => {
  console.log(`[whatsapp-service] Listening on port ${port}`);
  void bootSavedSessions();
});

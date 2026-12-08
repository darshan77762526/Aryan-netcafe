# NetCafe Digital Seva Platform — ₹0 Cloud-Only 3-Deployment Workspace

This repository is split into **3 independent deployments** sharing one Supabase database, engineered to run on **free cloud tiers** (`Vercel` + `Supabase` + `Render` + `cron-job.org`) with zero-Firebase VAPID Web Push notifications, installable PWA admin alerts, client-side photo compression, and persistent Baileys WhatsApp automation.

```text
netcafe-portal/
├── supabase/               # Shared PostgreSQL + strict is_admin() RLS + Storage SQL
│   ├── schema.sql          # Complete schema (CMS + Ops + Push + Storage + Realtime)
│   ├── operations_schema.sql
│   └── whatsapp_sessions.sql
├── public-site/            # Deployment A: Customer-Facing Next.js App (Vercel)
├── admin-portal/           # Deployment B: Private Admin PWA, Push, CMS & Crons (Vercel)
└── whatsapp-service/       # Deployment C: Persistent Node/Baileys Microservice (Render)
```

---

## Step 1: Generate Secrets & VAPID Keys

Run these once locally to generate strong secrets (`REVALIDATE_SECRET`, `CRON_SECRET`, `INTERNAL_NOTIFY_SECRET`, `WHATSAPP_INTERNAL_SECRET`) and VAPID keys:

```bash
# Generate 4 random 32-byte hex secrets
openssl rand -hex 32
openssl rand -hex 32
openssl rand -hex 32
openssl rand -hex 32

# Generate Zero-Firebase Web Push VAPID keys
npx web-push generate-vapid-keys
```

---

## Step 2: Supabase Free Setup (`supabase/`)

1. Create a free Supabase project and open **SQL Editor**.
2. Run [`supabase/schema.sql`](supabase/schema.sql) (creates CMS tables, `admin_users`, `is_admin()`, `service_orders`, `ledger_entries`, `admin_push_subscriptions`, RPCs, `supabase_realtime` publication, `site-assets`, and 15 MB `customer-uploads` private bucket).
3. Run [`supabase/whatsapp_sessions.sql`](supabase/whatsapp_sessions.sql).
4. In **Authentication → Providers → Email**, disable public signups, then create your Admin account under **Authentication → Users → Add user**.
5. Immediately authorize that account in **SQL Editor**:

```sql
INSERT INTO public.admin_users (user_id, email)
SELECT id, email FROM auth.users WHERE email = 'owner@example.com'
ON CONFLICT (user_id) DO NOTHING;
```

---

## Step 3: Deploy `whatsapp-service/` on Render Free (Deployment C)

Must run on a persistent Node.js host (`>= 20`) for Baileys WebSocket connections.

- **Root Directory:** `whatsapp-service`
- **Build Command:** `npm install`
- **Start Command:** `npm start`
- **Environment Variables:** Copy from [`whatsapp-service/.env.example`](whatsapp-service/.env.example)
  - `DATABASE_URL`: Use Supabase **Session Pooler** URI (`*.pooler.supabase.com:5432`) for IPv4 compatibility on Render Free.
  - `DB_SSL=true`
  - `ADMIN_ORIGIN`: Exact `https://` URL of your deployed `admin-portal` (Vercel B).
  - `WHATSAPP_INTERNAL_SECRET`: Shared internal secret.

---

## Step 4: Deploy `public-site/` on Vercel Free (Deployment A)

Customer portal (`/`, `/print`, `/drop`, `/tools`, `/apply`, `/track`) uploading directly from the browser to Supabase Storage with client-side image compression (`<= ~0.5 MB` for photos, untouched PDFs).

- **Root Directory:** `public-site`
- **Environment Variables:** Copy from [`public-site/.env.local.example`](public-site/.env.local.example)
  - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`
  - `REVALIDATE_SECRET` (matches `admin-portal`)
  - `ADMIN_PORTAL_URL` (deployed URL of `admin-portal`) & `INTERNAL_NOTIFY_SECRET` (matches `admin-portal`)

---

## Step 5: Deploy `admin-portal/` PWA on Vercel Free (Deployment B)

Private installable PWA Console (`/`, `/login`) with Supabase Realtime queue alerts, sound chime, VAPID Web Push, 8 CMS editors, and cron endpoints.

- **Root Directory:** `admin-portal`
- **Environment Variables:** Copy from [`admin-portal/.env.local.example`](admin-portal/.env.local.example)
- After deploying, open `admin-portal` -> **Alerts & Devices**, enable **Counter Sound Chime** & **Enable Push Notifications** (on iOS/iPad, tap **Share -> Add to Home Screen** first), and link your WhatsApp session under **WhatsApp Automation**.

---

## Step 6: Configure `cron-job.org` Free Schedules

Add these 3 HTTP `GET` jobs on `cron-job.org` (no laptop/PC needed):

1. **WhatsApp Keep-Alive (every 12 minutes):**
   - URL: `https://<your-render-service>.onrender.com/health`
2. **2-Hour File Privacy Purge (every 30 minutes):**
   - URL: `https://<your-admin-vercel-domain>/api/cron/cleanup`
   - Header: `Authorization: Bearer <CRON_SECRET>`
3. **Nightly Closing Report (daily at `21:30 IST` / `16:00 UTC`):**
   - URL: `https://<your-admin-vercel-domain>/api/cron/daily-report`
   - Header: `Authorization: Bearer <CRON_SECRET>`

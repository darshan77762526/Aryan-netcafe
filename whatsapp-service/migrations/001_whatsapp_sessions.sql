-- =============================================================================
-- Multi-Tenant Baileys WhatsApp Session Store
-- Run against the shared Supabase PostgreSQL database (DATABASE_URL).
-- =============================================================================

CREATE TABLE IF NOT EXISTS whatsapp_sessions (
    id SERIAL PRIMARY KEY,
    tenant_id VARCHAR(100) UNIQUE NOT NULL,
    session_data JSONB NOT NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_whatsapp_sessions_tenant_id
  ON whatsapp_sessions (tenant_id);

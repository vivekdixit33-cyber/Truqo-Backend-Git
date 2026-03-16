// src/config/migrate.js
// Run: node src/config/migrate.js
require('dotenv').config();
const { pool } = require('./database');
const logger = require('../utils/logger');

const migrations = `

-- ─────────────────────────────────────────────────────────
-- TRUQO Database Schema
-- ─────────────────────────────────────────────────────────

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─── SUBSCRIPTION PLANS ───────────────────────────────────
CREATE TABLE IF NOT EXISTS subscription_plans (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name         VARCHAR(50) NOT NULL UNIQUE,   -- starter | growth | premium
  display_name VARCHAR(100) NOT NULL,
  price_inr    DECIMAL(10,2) NOT NULL,
  price_usd    DECIMAL(10,2) DEFAULT 0,
  max_requests INTEGER NOT NULL DEFAULT 100,
  max_customers INTEGER NOT NULL DEFAULT 500,
  max_ai_responses INTEGER NOT NULL DEFAULT 20,
  features     JSONB DEFAULT '[]',
  is_active    BOOLEAN DEFAULT true,
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

-- ─── BUSINESSES ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS businesses (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_name     VARCHAR(255) NOT NULL,
  owner_name        VARCHAR(255) NOT NULL,
  email             VARCHAR(255) NOT NULL UNIQUE,
  phone             VARCHAR(20) NOT NULL,
  category          VARCHAR(100) NOT NULL,
  address           TEXT,
  city              VARCHAR(100),
  state             VARCHAR(100),
  country           VARCHAR(100) DEFAULT 'India',
  google_review_url TEXT,
  logo_url          TEXT,
  website           TEXT,
  slug              VARCHAR(255) UNIQUE,         -- used in QR URLs
  qr_token          UUID UNIQUE DEFAULT uuid_generate_v4(),
  plan_id           UUID REFERENCES subscription_plans(id),
  plan_status       VARCHAR(20) DEFAULT 'trial', -- trial | active | expired | cancelled
  trial_ends_at     TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '14 days'),
  plan_renews_at    TIMESTAMPTZ,
  is_active         BOOLEAN DEFAULT true,
  metadata          JSONB DEFAULT '{}',
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  updated_at        TIMESTAMPTZ DEFAULT NOW()
);

-- ─── USERS ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id     UUID REFERENCES businesses(id) ON DELETE CASCADE,
  name            VARCHAR(255) NOT NULL,
  email           VARCHAR(255) NOT NULL UNIQUE,
  password_hash   VARCHAR(255) NOT NULL,
  role            VARCHAR(20) NOT NULL DEFAULT 'business', -- business | super_admin
  is_active       BOOLEAN DEFAULT true,
  last_login_at   TIMESTAMPTZ,
  reset_token     VARCHAR(255),
  reset_token_exp TIMESTAMPTZ,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

-- ─── CUSTOMERS ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS customers (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id   UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  name          VARCHAR(255) NOT NULL,
  phone         VARCHAR(20),
  email         VARCHAR(255),
  visit_date    DATE,
  notes         TEXT,
  tags          TEXT[],
  metadata      JSONB DEFAULT '{}',
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

-- ─── FEEDBACK ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS feedback (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id     UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  customer_id     UUID REFERENCES customers(id) ON DELETE SET NULL,
  rating          SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  feedback_text   TEXT,
  contact_name    VARCHAR(255),
  contact_phone   VARCHAR(20),
  contact_email   VARCHAR(255),
  source          VARCHAR(20) DEFAULT 'qr',     -- qr | manual | link
  ip_address      INET,
  user_agent      TEXT,
  is_redirected_to_google BOOLEAN DEFAULT false,
  status          VARCHAR(20) DEFAULT 'pending', -- pending | read | resolved
  internal_notes  TEXT,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

-- ─── REVIEW REQUESTS (messages sent to customers) ─────────
CREATE TABLE IF NOT EXISTS review_requests (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id   UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  customer_id   UUID REFERENCES customers(id) ON DELETE SET NULL,
  channel       VARCHAR(20) NOT NULL, -- whatsapp | sms | email
  recipient     VARCHAR(255) NOT NULL, -- phone or email
  message_body  TEXT,
  status        VARCHAR(20) DEFAULT 'pending', -- pending | sent | delivered | failed
  provider_id   VARCHAR(255),         -- external message ID
  error_message TEXT,
  sent_at       TIMESTAMPTZ,
  delivered_at  TIMESTAMPTZ,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- ─── SUBSCRIPTIONS (billing records) ──────────────────────
CREATE TABLE IF NOT EXISTS subscriptions (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id     UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  plan_id         UUID NOT NULL REFERENCES subscription_plans(id),
  status          VARCHAR(20) DEFAULT 'active', -- active | cancelled | expired | failed
  amount          DECIMAL(10,2) NOT NULL,
  currency        VARCHAR(10) DEFAULT 'INR',
  payment_gateway VARCHAR(30) DEFAULT 'razorpay',
  gateway_sub_id  VARCHAR(255),        -- Razorpay subscription ID
  gateway_payment_id VARCHAR(255),
  billing_period_start TIMESTAMPTZ,
  billing_period_end   TIMESTAMPTZ,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

-- ─── AI RESPONSES LOG ─────────────────────────────────────
CREATE TABLE IF NOT EXISTS ai_responses (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id   UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  review_text   TEXT NOT NULL,
  tone          VARCHAR(30) DEFAULT 'professional',
  response_text TEXT NOT NULL,
  tokens_used   INTEGER,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- ─── INDEXES ──────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_businesses_slug       ON businesses(slug);
CREATE INDEX IF NOT EXISTS idx_businesses_qr_token   ON businesses(qr_token);
CREATE INDEX IF NOT EXISTS idx_businesses_email       ON businesses(email);
CREATE INDEX IF NOT EXISTS idx_users_email            ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_business         ON users(business_id);
CREATE INDEX IF NOT EXISTS idx_customers_business     ON customers(business_id);
CREATE INDEX IF NOT EXISTS idx_customers_phone        ON customers(phone);
CREATE INDEX IF NOT EXISTS idx_feedback_business      ON feedback(business_id);
CREATE INDEX IF NOT EXISTS idx_feedback_rating        ON feedback(rating);
CREATE INDEX IF NOT EXISTS idx_feedback_created       ON feedback(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_review_requests_biz    ON review_requests(business_id);
CREATE INDEX IF NOT EXISTS idx_review_requests_status ON review_requests(status);
CREATE INDEX IF NOT EXISTS idx_subscriptions_biz      ON subscriptions(business_id);

-- ─── UPDATED_AT TRIGGER ───────────────────────────────────
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ language 'plpgsql';

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_businesses_updated_at') THEN
    CREATE TRIGGER trg_businesses_updated_at BEFORE UPDATE ON businesses
      FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_users_updated_at') THEN
    CREATE TRIGGER trg_users_updated_at BEFORE UPDATE ON users
      FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_customers_updated_at') THEN
    CREATE TRIGGER trg_customers_updated_at BEFORE UPDATE ON customers
      FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_feedback_updated_at') THEN
    CREATE TRIGGER trg_feedback_updated_at BEFORE UPDATE ON feedback
      FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
  END IF;
END $$;
`;

async function runMigrations() {
  const client = await pool.connect();
  try {
    logger.info('Running database migrations...');
    await client.query(migrations);
    logger.info('✅ Migrations completed successfully');
  } catch (err) {
    logger.error('Migration failed:', err.message);
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

runMigrations().catch((err) => {
  console.error('Migration error:', err);
  process.exit(1);
});

-- ListLift D1 Billing Integrity, Subscription Lifecycle, Share Expiry & Contact Submissions Migration

ALTER TABLE listings ADD COLUMN expires_at TEXT;

ALTER TABLE subscriptions ADD COLUMN item_id TEXT;
ALTER TABLE subscriptions ADD COLUMN billing_interval TEXT NOT NULL DEFAULT 'monthly';
ALTER TABLE subscriptions ADD COLUMN cancel_at_period_end INTEGER NOT NULL DEFAULT 0;

ALTER TABLE credit_ledger ADD COLUMN resource TEXT NOT NULL DEFAULT 'listing_credit';

CREATE TABLE IF NOT EXISTS contact_submissions (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  topic TEXT NOT NULL,
  notes TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- migrations/0004_usage_ledger.sql
CREATE TABLE IF NOT EXISTS usage_ledger (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  period_ym TEXT NOT NULL,
  ai_queries_used INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, period_ym)
);

-- Additive: server-side AI usage ledger for daily run and monthly token limits.
CREATE TABLE IF NOT EXISTS v3_ai_usage (id TEXT PRIMARY KEY, task_id TEXT, actor_id TEXT, provider TEXT NOT NULL, model TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','ok','error')), input_tokens INTEGER NOT NULL DEFAULT 0, output_tokens INTEGER NOT NULL DEFAULT 0, error TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_v3_ai_usage_created ON v3_ai_usage(created_at);

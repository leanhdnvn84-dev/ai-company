-- Additive: keep each agent run's output so earlier results can be reviewed.
ALTER TABLE v3_ai_usage ADD COLUMN output TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_v3_ai_usage_task ON v3_ai_usage(task_id, created_at);
ALTER TABLE v3_ai_usage ADD COLUMN department TEXT NOT NULL DEFAULT '';

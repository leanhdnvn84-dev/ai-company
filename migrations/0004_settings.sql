-- Additive: app-wide settings (e.g. the default AI provider chosen by an admin).
CREATE TABLE IF NOT EXISTS v3_settings(key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL, updated_by TEXT);

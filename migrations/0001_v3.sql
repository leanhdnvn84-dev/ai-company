-- Additive V3 schema. Existing V2 tables are left untouched.
CREATE TABLE IF NOT EXISTS v3_users (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('owner','admin','manager','member','viewer')), salt TEXT NOT NULL, password_hash TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS v3_sessions (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES v3_users(id), expires_at TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS v3_projects (id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'active', owner_id TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS v3_tasks (id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', department TEXT NOT NULL, project_id TEXT, assignee_id TEXT, priority TEXT NOT NULL DEFAULT 'normal', status TEXT NOT NULL DEFAULT 'pending', review_status TEXT NOT NULL DEFAULT 'required', result TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS v3_employees (id TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL, department TEXT NOT NULL, email TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'active', created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS v3_documents (id TEXT PRIMARY KEY, title TEXT NOT NULL, content TEXT NOT NULL DEFAULT '', project_id TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS v3_events (id TEXT PRIMARY KEY, title TEXT NOT NULL, starts_at TEXT NOT NULL, ends_at TEXT NOT NULL, project_id TEXT, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS v3_budget (id TEXT PRIMARY KEY, title TEXT NOT NULL, amount_cents INTEGER NOT NULL, currency TEXT NOT NULL DEFAULT 'VND', type TEXT NOT NULL CHECK(type IN ('income','expense')), project_id TEXT, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS v3_audit (id TEXT PRIMARY KEY, actor_id TEXT, action TEXT NOT NULL, entity TEXT NOT NULL, entity_id TEXT, detail TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_v3_tasks_status ON v3_tasks(status, created_at);
CREATE INDEX IF NOT EXISTS idx_v3_tasks_project ON v3_tasks(project_id);
CREATE INDEX IF NOT EXISTS idx_v3_sessions_user ON v3_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_v3_events_starts ON v3_events(starts_at);
CREATE INDEX IF NOT EXISTS idx_v3_audit_created ON v3_audit(created_at);

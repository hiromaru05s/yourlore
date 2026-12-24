-- No automatic grants. Entitlements come from approved rewards.
CREATE TABLE IF NOT EXISTS user_emotes (
 user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 owned TEXT NOT NULL DEFAULT '[]',
 equipped TEXT NOT NULL DEFAULT '[]',
 last_sent_at INTEGER
);

CREATE TABLE IF NOT EXISTS expedition_saves (
  user_id TEXT PRIMARY KEY NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  revision INTEGER NOT NULL CHECK (revision > 0),
  payload TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

-- The first read freezes the lineup. Quantities come from the existing ledger.
CREATE TABLE IF NOT EXISTS daily_starter_lineups (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  cards TEXT NOT NULL,
  PRIMARY KEY(user_id, day)
);

-- Owner-issued, single-use password reset links.
--
-- The site cannot send email (no verified sending domain), and agencies are
-- signed up in person, so the delivery path is a link the owner generates and
-- hands over. That makes the token a credential in transit: it is stored as a
-- SHA-256 hash, never in the clear, it expires, and it dies on first use.
--
-- Hand-written to match this repository's journal convention (the drizzle/meta
-- snapshots stop before 0022, so `generate` would re-emit applied statements).
CREATE TABLE IF NOT EXISTS password_reset_tokens (
  token_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash varchar(64) NOT NULL UNIQUE,
  expires_at timestamp with time zone NOT NULL,
  used_at timestamp with time zone,
  created_by integer REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS password_reset_tokens_user_idx ON password_reset_tokens (user_id);

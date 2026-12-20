-- Long-term rental leads.
--
-- Kamal, 20 December 2026: a separate slot for long-term rental («خانة بوحدها»)
-- where the request comes to the site's own inbox and he intermediates with the
-- agencies. The request is a lead, not a booking: nothing is reserved and no
-- price is quoted, so this table holds what the visitor typed and nothing else.
--
-- The row is written BEFORE the notification email, because on this deployment
-- the mail provider has no verified sending domain: a refused email is the
-- normal state, and a request that only ever existed as an email would be lost
-- with it. `email_status` records what happened to the email so a lost one is
-- visible on the row instead of in a console log.
--
-- Hand-written to match this repository's journal convention (the drizzle/meta
-- snapshots stop before 0022, so `generate` would re-emit applied statements).
CREATE TABLE IF NOT EXISTS long_term_rental_leads (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  -- 'car' or 'property': what the person wants to rent.
  kind varchar(16) NOT NULL,
  city varchar(120) NOT NULL,
  -- The month the rental should start, as YYYY-MM.
  start_month varchar(7) NOT NULL,
  months integer NOT NULL,
  -- What they said they could pay per month, in dirhams. Optional.
  budget_mad integer,
  name varchar(120) NOT NULL,
  email varchar(320) NOT NULL,
  phone varchar(32),
  -- sent | failed | skipped | not_sent. Skipped means the provider is not
  -- configured; failed carries the provider's own reason in email_reason.
  email_status varchar(16) NOT NULL DEFAULT 'not_sent',
  email_reason text,
  email_sent_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- The owner reads these newest-first; there is no other access path yet.
CREATE INDEX IF NOT EXISTS long_term_rental_leads_created_idx ON long_term_rental_leads (created_at);

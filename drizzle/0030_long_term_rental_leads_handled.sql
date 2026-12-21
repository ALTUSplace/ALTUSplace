-- Long-term rental leads: one writable column, so the owner can tell a handled
-- request from a new one.
--
-- The lead's own fields are never edited and the row is never deleted; the
-- screen that reads them is read-only otherwise (see the super-admin leads
-- page). Additive only, so it is safe to run on a table that already holds rows.
ALTER TABLE long_term_rental_leads
  ADD COLUMN IF NOT EXISTS handled_at timestamp with time zone;

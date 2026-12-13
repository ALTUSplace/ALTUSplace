# Incident: date-filtered search, booked dates and comments all fail with 500 (bookings / listing_comments)

- **Severity:** P0 production. Any date-based search returns "0 offers available"; the booking calendar on every car page never loads; the comment thread on every listing stays on "loading comments".
- **Detected:** 2026-12-13, from the live site (`https://altusplace.vercel.app`).
- **Status at time of writing:** symptom reproduced and narrowed, **root cause not confirmed** — it needs one read-only query against the production database (section 6). The code change in this PR stops the leak and logs the real error; it does not repair the schema.
- **Scope of this document:** diagnosis only. No migration, no data change, no deploy.

## 1. Symptom, reproduced against production

| Request | Result |
| --- | --- |
| `listings.list` with `startDate`/`endDate` | HTTP **500**, `/search` then shows «تم العثور على 0 عروض متاحة» |
| `listings.list` without dates | **200**, 13 listings |
| `listings.getBookedDates` for any listing | HTTP **500** — the booking calendar on `/car/<id>` never loads |
| `comments.listByListing` for any listing | HTTP **500** — the comment section never leaves its loading state |

The failure is not limited to one procedure, and the two failures share one shape: a
query against a table with a `status` column in its `WHERE`.

## 2. Exact failing queries, as production returned them

These are the messages the API handed to the browser, verbatim. They are the reason for
the masking change in this PR.

```
listings.list            Failed query: select "listing_id", "start_date", "end_date" from "bookings"
                         where "bookings"."status" = $1
                         params: Confirmed

listings.getBookedDates  Failed query: select "start_date", "end_date" from "bookings"
                         where ("bookings"."listing_id" = $1 and "bookings"."status" = $2)
                         params: 1,Confirmed

comments.listByListing   Failed query: select "listing_comments"."comment_id", "listing_comments"."parent_id",
                         "listing_comments"."body", "users"."name", "listing_comments"."author_id",
                         "listing_comments"."created_at" from "listing_comments"
                         inner join "users" on "listing_comments"."author_id" = "users"."id"
                         where ("listing_comments"."listing_id" = $1 and "listing_comments"."status" = $2)
                         order by "listing_comments"."comment_id" desc limit $3
                         params: 1,visible,11
```

Reproduce (read-only, public endpoints):

```
curl 'https://altusplace.vercel.app/api/trpc/listings.list?input=%7B%22json%22%3A%7B%22startDate%22%3A%222027-01-10%22%2C%22endDate%22%3A%222027-01-12%22%7D%7D'
curl 'https://altusplace.vercel.app/api/trpc/listings.getBookedDates?input=%7B%22json%22%3A%7B%22listingId%22%3A1%7D%7D'
curl 'https://altusplace.vercel.app/api/trpc/comments.listByListing?input=%7B%22json%22%3A%7B%22listingId%22%3A1%2C%22limit%22%3A10%7D%7D'
```

## 3. What still works, and why that matters

| Query | Tables | Result |
| --- | --- | --- |
| `listings.list` (no dates) | `listings`, `users`, `reviews` | 200 |
| `listings.getById` | `listings`, `users`, `reviews` | 200 |
| `reviews.listByListing` | `reviews` | 200 |
| `listings.list` (with dates) | + `bookings` | **500** |
| `comments.listByListing` | `listing_comments`, `users` | **500** |

Two tables fail: `bookings` and `listing_comments`. Everything that touches `listings`,
`users` and `reviews` succeeds. So this is not a broken connection, a missing
`DATABASE_URL`, or a general outage — it is specific to those two tables.

## 4. The application code is not the cause

- `drizzle/schema.ts:218-251` declares `bookings` with `listing_id`, `start_date`,
  `end_date` and `status` (`bookingStatusEnum`, values `Pending|Confirmed|Cancelled`).
- `drizzle/0000_soft_skreet.sql` creates the `booking_status` enum with exactly those
  three labels and the `bookings` table with those columns; `listing_comments` comes from
  the same baseline migration.
- The failing statements are exactly what Drizzle generates from that schema, and the
  same code paths succeed against a database that has it.

So the code and the schema agree; production does not match them. This is the same
class of failure as `docs/incident-reviews-schema.md` (missing `cleanliness_score`), and
the mechanism there was worth remembering: `drizzle/0020_detailed_ratings.sql` existed
but was **not registered in `drizzle/meta/_journal.json`**, and both migration runners in
this repo are journal-driven. A migration can therefore exist in the repository and
still be structurally unappliable.

The journal is consistent today (`_journal.json` lists 22 entries and 22 `.sql` files
match), so the gap, if any, is older than that.

## 5. Candidate causes, ranked

| # | Candidate | What it would mean | How it shows up |
| --- | --- | --- | --- |
| 1 | `status` column missing on one or both tables | The tables were created by an older script and never got `status` | `column "status" does not exist` (SQLSTATE 42703) |
| 2 | Enum label mismatch | `booking_status` / comment status enum exists with different labels (e.g. lowercase `confirmed`, or a text status where the code sends `Confirmed` / `visible`) | `invalid input value for enum ...` (SQLSTATE 22P02) |
| 3 | Table missing entirely | The table was never created in this database | `relation "bookings" does not exist` (SQLSTATE 42P01) |
| 4 | Table-level privilege missing | The runtime role has no `SELECT` on these two tables | `permission denied for table bookings` (SQLSTATE 42501) |

All four produce the same `Failed query: ...` message at the tRPC layer, because Drizzle
wraps the driver error and only the wrapper's message is serialised. That is why the
diagnosis needs one look at the database, not more guessing.

## 6. The one check that settles it (read-only, safe in production)

```sql
-- 1. do the tables and columns exist?
select table_name, column_name, data_type, udt_name
from information_schema.columns
where table_schema = 'public'
  and table_name in ('bookings', 'listing_comments')
order by table_name, ordinal_position;

-- 2. what labels do the status enums actually carry?
select t.typname, e.enumlabel
from pg_type t
join pg_enum e on e.enumtypid = t.oid
where t.typname in ('booking_status')
order by t.typname, e.enumsortorder;

-- 3. can the runtime role read them?
select grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public' and table_name in ('bookings', 'listing_comments');
```

The first result decides it:

- `status` absent → candidate 1.
- `status` present, enum labels differ from the code → candidate 2.
- table absent → candidate 3.
- everything present and granted → the remaining explanation is a schema/role mismatch
  between environments, and the `grantee` list from query 3 is the next thing to read.

## 7. Why the existing repair script may not be enough

`scripts/sql/repair_prod_schema.sql` is additive and idempotent, but two details matter:

- Its `bookings` section is `CREATE TABLE IF NOT EXISTS ...` followed by `ADD COLUMN IF
  NOT EXISTS` for the *newer* columns only. If the table already exists without
  `status`, **the script silently does nothing** — `CREATE TABLE IF NOT EXISTS` is a
  no-op and `status` is not in the `ADD COLUMN` list.
- Its preflight missing-column check covers `listings`, `users`, `platform_settings` and
  `reviews` — not `bookings`, and not `listing_comments` at all.

So the script is not a fix for this incident as written. It should not be run against
production on the strength of this document either; the preflight in section 6 comes
first, and the repair needs the user's approval.

## 8. What this PR changes, and what it deliberately does not

Changed:

- `server/_core/trpc.ts` — every unexpected server-side failure is logged in full on the
  server (statement, parameters, cause) and returned to the browser as one generic
  Arabic message. This is what stops the query text leaking; it also means the next
  occurrence leaves the real error in the Vercel log.
- `client/src/pages/CarDetails.tsx`, `client/src/components/CommentSection.tsx` — one
  retry instead of three, and a visible notice when the availability lookup fails, so a
  failing table no longer looks like an endless spinner or an all-free calendar.

Not changed, on purpose:

- No migration, no `ALTER TABLE`, no data change, no deploy.
- No change to `bookings` or `listing_comments` in `drizzle/schema.ts` — the schema is
  correct; production is what needs to catch up.

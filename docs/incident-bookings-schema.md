# Incident: date-filtered search and booking calendar return 500 (production `bookings` is a legacy table)

- **Severity:** P1 production. `/search` with any `startDate`/`endDate` shows
  "0 offers available"; the booking calendar on a car page never loads.
- **Detected:** 2026-12-13, from production symptoms + browser-visible API errors.
- **Status:** root-caused by a read-only probe (below). Companion PR masks
  internal errors server-side (Step 1). **The schema fix is NOT applied and is
  not in that PR** — it needs a separately approved, human-run database change.
  Do not deploy/run anything against production from this document alone.

## 1. Symptom

| Request                                               | Result                                                           |
| ----------------------------------------------------- | ---------------------------------------------------------------- |
| `/search` with `startDate` + `endDate`                | HTTP **500** from `listings.list`; UI shows "0 offers available" |
| Same search without dates                             | **200**, 9 cars                                                  |
| Car page booking calendar (`listings.getBookedDates`) | HTTP **500**, calendar never loads                               |

Browser-visible error (both date paths):

```
Failed query: select "listing_id", "start_date", "end_date" from "bookings"
where "bookings"."status" = $1
params: Confirmed
```

That string is Drizzle's wrapper message. Stopping there shows the SQL but
hides the driver cause — which is why Step 1 (below) exists.

## 2. Confirmed root cause

Read-only probe against the `DATABASE_URL` in `.env.production.local`
(2026-12-13): `information_schema` reads plus the exact failing `SELECT ...
LIMIT 0`. No writes were made. The query reproduces verbatim:

```
SQLSTATE 42703  column "listing_id" does not exist   (position 8)
```

`start_date`, `end_date`, and `status` each exist individually. The failing
column is the first one the query selects.

### Expected vs. actual `public.bookings`

Declared intent — `drizzle/schema.ts:218-251`, created by
`drizzle/0000_soft_skreet.sql:61-78` (journal idx 0):

| Column                                                    | Declared                                             |
| --------------------------------------------------------- | ---------------------------------------------------- |
| `booking_id`                                              | integer PK, GENERATED ALWAYS AS IDENTITY             |
| `renter_id`, `listing_id`                                 | integer NOT NULL                                     |
| `secondary_listing_id`                                    | integer                                              |
| `start_date`, `end_date`                                  | timestamp NOT NULL                                   |
| `total_price`, `commission_fee`, `net_profit`             | integer NOT NULL                                     |
| `add_ons`, residency/identity/flight/cancellation columns | jsonb/varchar/timestamp (migrations 0002/0005/0007+) |
| `status`                                                  | `booking_status` enum NOT NULL                       |
| `createdAt`                                               | timestamp NOT NULL (quoted camelCase)                |

Actual in the probed production database:

| Aspect           | Actual                                                                                                                                                                                        |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Columns          | `id` uuid PK, `car_id` uuid, `customer_name` text, `customer_phone` text, `start_date` **date**, `end_date` **date**, `total_price` numeric, `status` **text NULL**, `created_at` timestamptz |
| Rows             | **0**                                                                                                                                                                                         |
| Indexes          | only `bookings_pkey` (no `bookings_listing_status_dates_idx` etc.)                                                                                                                            |
| Migration ledger | `drizzle.__drizzle_migrations` does not exist (`42P01`)                                                                                                                                       |

This is a legacy template-shaped bookings table, not the drizzle schema.
`listings`, `users`, and `reviews` in the same database **do** match the
current schema — which is exactly why the dateless search works.

## 3. Why only the date paths fail publicly

- `listings.list` (`server/routers.ts:1829-1831`) and `listings.search`
  (`:1967-1969`) query `bookings` **only** when a date range is requested;
  without dates they never touch the table.
- `listings.getBookedDates` (`:2123`) always queries it.

Blast radius is wider than the two reported symptoms: every procedure that
selects drizzle `bookings` columns (e.g. `bookings.list` via
`getTableColumns`, `bookings.create` inserts, `admin.bookings`,
`bookings.ownerList`) is broken against this table shape. The date paths are
just the first ones an unauthenticated visitor hits.

## 4. How the legacy table survived (inferred)

Exact chronology cannot be recovered from the database alone (there is no
migration ledger). Two mechanisms in this repo would silently keep a
pre-existing `bookings` table instead of creating the declared one:

- `scripts/migrate.mjs:180-184` — skips `CREATE TABLE` when the table
  already exists ("table already exists -> skip").
- `scripts/sql/repair_prod_schema.sql:210` — `CREATE TABLE IF NOT EXISTS
public.bookings (...)` is a no-op on an existing table, and its bookings
  ALTERs (`:591-606`) never add `listing_id`/`renter_id`/etc.; its index at
  `:667` on `("listing_id", ...)` would fail the whole transaction.

So **do not** blind-run `repair_prod_schema.sql` against this table, and do
not stop at "add `listing_id`": the primary key, types, and most columns
diverge. Migration `0022` (FKs referencing `bookings.booking_id`) likewise
assumes the declared shape and cannot have applied against this table.

## 5. Step 1 (companion PR): stop leaking driver errors

`server/_core/trpc.ts` previously registered no `errorFormatter`, so tRPC v11
surfaced the raw driver message (`Failed query: ... params: ...`) to the
browser. The companion change adds one formatter on the shared `t` instance
(every tier derives from it):

- `INTERNAL_SERVER_ERROR` (any unexpected throw, including Drizzle/Postgres
  driver errors): full error + `cause` chain (SQLSTATE, detail, stack) logged
  server-side via `logger.error`; client receives a generic
  `"Internal server error"` with no stack.
- Deliberate errors (`UNAUTHORIZED`, `FORBIDDEN`, `BAD_REQUEST`,
  `NOT_FOUND`, `TOO_MANY_REQUESTS`): code and message unchanged.

Known effect: messages thrown deliberately as `INTERNAL_SERVER_ERROR` (e.g.
the Arabic "database unavailable" strings) and plain-`Error` business throws
(already HTTP 500 today) now also return the generic text. Converting
intentional user-facing throws to proper TRPC codes is a separate follow-up.

This stops the leak; it does not fix search. Date-filtered queries will still
500 (now generically) until §6 is executed.

## 6. Required schema fix — human-run, separately approved

1. **Confirm you are pointed at the serving database.** Compare the Vercel
   production `DATABASE_URL` project with the probed one (`.env.production.local`
   was used here). Acting on the wrong project is worse than waiting.
2. **Snapshot/backup** the production database first.
3. **Re-verify `bookings` row count on the serving DB.** Probed DB: 0 rows.
   If rows > 0, **stop** — legacy rows (`car_id`, `customer_name/phone`) need a
   deliberate data-mapping decision; there is no safe automatic conversion to
   (`listing_id`, `renter_id`, fees).
4. If empty: create the declared table (replace the legacy table) — columns
   per `drizzle/schema.ts`, indexes `bookings_listing_status_dates_idx`,
   `bookings_renter_id_idx`, `bookings_status_idx`, then FKs from migration
   0022 (`NOT VALID`, validate after orphan preflight).
5. **Reconcile the migration ledger** for this database so future
   `pnpm db:migrate` runs neither replay nor conflict (this DB currently has
   no `drizzle.__drizzle_migrations`; `listings`/`users`/`reviews` already
   match the declared schema).
6. **Smoke-check (read-only):**

   ```sql
   SELECT "listing_id", "start_date", "end_date"
   FROM "bookings" WHERE "bookings"."status" = 'Confirmed' LIMIT 0;
   ```

   Then `/search` with dates and a car page's booking calendar in the app.

Rollback: restore from the Step 2 snapshot. Do not improvise column-by-column
patches on the legacy table as a substitute.

## 7. Confidence and limits

- **Confirmed:** SQLSTATE/column (reproduced), prod-vs-declared column sets,
  0 rows / single index / missing ledger in the probed DB, and the code paths
  that trigger the query only with dates.
- **Inferred, labeled as such:** §4 survival mechanism and chronology.
- **To verify before acting:** that Vercel production serves from the probed
  project, and the row count there at execution time.

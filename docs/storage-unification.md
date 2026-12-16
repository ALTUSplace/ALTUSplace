# Moving media into the database project

Decision on 2026-12-16, after the opposite decision was recorded earlier the
same day: media storage moves from the separate Supabase project into the
project that already holds the database. One project, one login, one bill, and
no dependence on a project nobody can administer.

This supersedes the "keep the two projects separate" note in the media-storage
document that is still in review.

## What moves, and what does not

| What | Before | After |
| --- | --- | --- |
| Postgres | `nquqlqlkycpeutxyehly` | unchanged |
| Bucket `altusplace` | `bndamyekddqkvrsnmfhe` | `nquqlqlkycpeutxyehly` |
| Object keys | `users/<id>/listings/…`, `users/<id>/kyc/…`, … | **identical, byte for byte** |
| Database rows | `/storage/<key>` paths | unchanged |
| Code | `server/storage.ts` only | unchanged |

Because the keys are copied verbatim, nothing in the database changes and every
`/storage/<key>` URL keeps working. The switch is two environment variables.

## How the copy runs

`scripts/migrate-storage.mjs`, run from a machine that has the source
credentials:

```
# plan only
OLD_URL=… OLD_SERVICE_ROLE_KEY=… NEW_SERVICE_ROLE_KEY=… \
  node scripts/migrate-storage.mjs --dry-run

# copy, then run it again: the second run must report every object as skipped
OLD_URL=… OLD_SERVICE_ROLE_KEY=… NEW_SERVICE_ROLE_KEY=… \
  node scripts/migrate-storage.mjs

# hash-compare a sample across prefixes, plus every users/1345/checkout object
OLD_URL=… OLD_SERVICE_ROLE_KEY=… NEW_SERVICE_ROLE_KEY=… \
  node scripts/migrate-storage.mjs --compare 10
```

The script creates the target bucket private if it is missing, never
overwrites, never deletes, and ends with the diff between the two key lists. A
non-empty diff exits non-zero: do not switch on a non-empty diff.

## Verification before the switch

1. A listing photo, unauthenticated: `GET /storage/users/<id>/listings/<key>`
   answers `307` to a signed URL, and following it answers `200 image/…`.
2. Ten objects across prefixes: identical sha256 in both projects.
3. A `users/<id>/checkout/` object: the proxy answers 404 to an unauthenticated
   request by design, so compare the object directly in both buckets instead.
   Identical size and sha256.

## The switch, and the rollback

Set `SUPABASE_URL=https://nquqlqlkycpeutxyehly.supabase.co` and
`SUPABASE_SERVICE_ROLE_KEY` to the database project's service key, in every
Vercel scope, and deploy once. Then repeat the three checks above.

Rollback is the same two variables pointing back at
`bndamyekddqkvrsnmfhe`. The source bucket is never modified, so a rollback
loses nothing. The source project must not be deleted until the new bucket has
served production for a week.

## Status

- Copy script written, tested against a dry run only.
- The copy itself has not run: the source credentials exist only in Vercel's
  production environment, and no one with access to them has run the script
  yet.
- The environment switch has not happened.

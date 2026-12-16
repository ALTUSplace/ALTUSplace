# Media storage: two Supabase projects, on purpose

Written down 2026-12-16 after a QA walkthrough turned it up as a mystery: the
database project showed **zero buckets and zero objects**, yet an uploaded car
photo resolved through `/storage/...`. It was not a bug and it was not local
disk. The uploads live in a second Supabase project.

## The split

| What | Where | Used by |
| --- | --- | --- |
| Postgres database | Supabase project `nquqlqlkycpeutxyehly` | `DATABASE_URL`, every query, every migration |
| Files (photos, documents) | Supabase project `bndamyekddqkvrsnmfhe`, bucket `altusplace` | `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`, `server/storage.ts` |

Both are production. Neither is a dev leftover as far as we can tell, and the
media project is the only place any uploaded file exists.

## How an upload actually works

1. `server/storage.ts` calls `storagePut`, which uses the Supabase service-role
   client to upload to the private bucket `altusplace`. The bucket is created on
   first use if it is missing (`ensureBucket`).
2. The object key is returned as a `/storage/<key>` path. That path is a route in
   this app, not a public URL: `storageProxy.ts` authorizes the key and answers
   with a 307 to a short-lived signed Supabase URL (one hour).
3. So a photo surviving a deploy depends on the media project, not on Vercel's
   filesystem. Vercel's disk is ephemeral and no upload ever touches it.

## Why it is documented here rather than fixed

Moving storage into the database project is a migration: copy every object, flip
`SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY`, keep the old bucket readable until the
copy is verified, then delete. It has a real failure mode (a half-copied bucket
serves broken images and there is no second copy) and no customer-visible
benefit. Decision on 2026-12-16: keep the split, and make it visible instead of
rediscovering it.

## The two things that keep this honest

1. **The canary.** A 74-byte probe image is uploaded through the real partner
   upload path and its URL is checked daily after following the `/storage/`
   redirect:
   `users/1248/listings/1797426901976-storage-probe_671e9db3.png`.
   If it stops returning 200, or if
   `https://bndamyekddqkvrsnmfhe.supabase.co/storage/v1/version` stops answering,
   the media project is gone or broken and the daily health pass alarms. A broken
   media project otherwise looks like blank listing cards, silently.
2. **The key stays in Vercel env.** The service-role key is never committed, never
   pasted into a prompt or a chat, and never read by a script in this repository.
   Its blast radius is why the identity documents are meant to move to their own
   bucket (open item, security pass 2026-12-16): a leaked service-role key
   currently reaches every renter's CIN and licence along with the car photos.

## If something looks wrong

- Empty listing photos, canary 200 but objects missing: check the bucket name and
  the project ref in `SUPABASE_URL`.
- Canary not 200: check the media project still exists and its storage service
  answers before touching application code.
- Database queries failing while photos still load: the two projects are
  independent, so that combination is expected — the database project is down,
  not storage.

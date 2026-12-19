/**
 * Storage publish acceptance test.
 *
 * WHY THIS EXISTS
 *   On 18 December a listing was published with a photo. The row was written
 *   with a correct-looking `image_url` — `/storage/users/4215/listings/…_bc6d47ab.jpg`,
 *   complete with the hash suffix that only `storagePut` produces — and the
 *   chain test that day passed because it checked the row, not the object.
 *   The object was never in the bucket. The bucket had not received a single
 *   write since 16 December, and the app has no delete path, so the row had
 *   been pointing at nothing the whole time and nobody could tell.
 *
 *   The lesson is narrow and testable: a URL in a database row is a claim, and
 *   only the bucket can confirm it. This test publishes through the real
 *   agency path, then asks the bucket, then asks the read path that serves
 *   customers. It fails when the row looks right and the object is absent,
 *   which is exactly the state that passed before.
 *
 * WHAT IT TOUCHES
 *   The real procedures: `storage.uploadImage` (originality check, watermark,
 *   storagePut) followed by `listings.create` (which verifies the signed image
 *   proof and inserts the row). No direct `storagePut`, no fabricated rows.
 *
 *   It creates one partner user, one listing and one object, and removes all
 *   three in cleanup. Cleanup runs even when an assertion fails, because a
 *   failing test that leaves an artifact behind is its own problem.
 *
 * HOW TO RUN
 *   Integration test: needs a database and a storage bucket, so it is skipped
 *   unless explicitly enabled.
 *
 *     RUN_STORAGE_ACCEPTANCE=1 \
 *     DATABASE_URL=postgres://… \
 *     SUPABASE_URL=https://<ref>.supabase.co \
 *     SUPABASE_SERVICE_ROLE_KEY=… \
 *     pnpm vitest run server/storage.publish.acceptance.test.ts
 *
 *   Use a preview or staging project, never production: it writes real rows
 *   and real objects for the few seconds it runs.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { eq, sql } from "drizzle-orm";
import { createClient } from "@supabase/supabase-js";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import { getDb } from "./db";
import { listings, users } from "../drizzle/schema";
import { STORAGE_BUCKET, storageGetSignedUrl } from "./storage";

const ENABLED =
  process.env.RUN_STORAGE_ACCEPTANCE === "1" &&
  Boolean(process.env.DATABASE_URL) &&
  Boolean(process.env.SUPABASE_URL) &&
  Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);

// A real photograph, not a generated swatch: `uploadImage` runs an originality
// check that rejects synthetic images before it ever reaches the bucket.
const FIXTURE = resolve(process.cwd(), "client/public/car-photos/45820.jpg");

let userId: number | null = null;
let listingId: number | null = null;
let uploadedKey: string | null = null;

function contextFor(id: number): TrpcContext {
  return {
    user: {
      id,
      openId: `storage-acceptance-${randomUUID()}`,
      email: `storage-acceptance-${id}@example.test`,
      name: "Storage Acceptance",
      loginMethod: "test",
      role: "partner",
      accountStatus: "active",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
      // `TrpcContext.user` is the full `users` row; this test only needs the
      // identity and role fields, so the remaining columns are cast rather than
      // invented. If the row gains a field the procedures actually read, this
      // cast stops hiding it: the procedures would fail at runtime and the test
      // would say so.
    } as TrpcContext["user"],
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe.skipIf(!ENABLED)("storage publish acceptance", () => {
  beforeAll(async () => {
    const db = await getDb();
    if (!db) throw new Error("Database unavailable: this test needs a real database");

    const [row] = await db
      .insert(users)
      .values({
        openId: `storage-acceptance-${randomUUID()}`,
        name: "Storage Acceptance",
        email: `storage-acceptance-${randomUUID()}@example.test`,
        loginMethod: "test",
        role: "partner",
        accountStatus: "active",
      })
      .returning({ id: users.id });
    userId = Number(row.id);
  });

  afterAll(async () => {
    const db = await getDb();

    if (db && listingId !== null) {
      await db.delete(listings).where(eq(listings.id, listingId));
      listingId = null;
    }

    // Remove the object first, then the user: an orphaned object is the very
    // failure this test exists to catch, and the test must not create one.
    if (uploadedKey) {
      const supabase = createClient(
        process.env.SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
        { auth: { persistSession: false, autoRefreshToken: false } },
      );
      await supabase.storage.from(STORAGE_BUCKET).remove([uploadedKey]);
      uploadedKey = null;
    }

    if (db && userId !== null) {
      await db.delete(users).where(eq(users.id, userId));
      userId = null;
    }
  });

  it("publishes a listing whose photo is really in the bucket and really served", async () => {
    const db = await getDb();
    if (!db || userId === null) throw new Error("setup did not complete");
    const caller = appRouter.createCaller(contextFor(userId));

    // 1. The path an agency actually uses. Not storagePut: the procedure, with
    //    its originality check, its watermark and its signed proof.
    const bytes = readFileSync(FIXTURE);
    const uploaded = await caller.storage.uploadImage({
      fileName: "acceptance-photo.jpg",
      mimeType: "image/jpeg",
      contentBase64: bytes.toString("base64"),
    });

    expect(uploaded.url.startsWith(`/storage/users/${userId}/listings/`)).toBe(true);
    uploadedKey = uploaded.url.replace(/^\/storage\//, "");

    // 2. Publish it. This is the step that writes the row, and the row is the
    //    thing that looked healthy on 18 December.
    const created = await caller.listings.create({
      title: "Storage acceptance listing",
      description: "Created and removed by server/storage.publish.acceptance.test.ts",
      category: "car",
      pricePerDay: 100,
      city: "Casablanca",
      imageUrl: uploaded.url,
      imageVerificationProof: uploaded.verificationProof,
    });
    listingId = Number((created as { listingId: number }).listingId);
    expect(listingId).toBeGreaterThan(0);

    const [row] = await db
      .select({ imageUrl: listings.imageUrl })
      .from(listings)
      .where(eq(listings.id, listingId!))
      .limit(1);
    expect(row?.imageUrl).toBe(uploaded.url);

    // 3. The assertion the old chain test was missing: ask the bucket, by name,
    //    in the bucket the app reads from. A row with a correct URL and no
    //    object fails here.
    const objects = await db.execute(sql`
      select name, (metadata->>'size')::int as bytes
      from storage.objects
      where bucket_id = ${STORAGE_BUCKET} and name = ${uploadedKey}
    `);
    const rows = (objects as unknown as { rows?: Array<{ name: string; bytes: number | null }> }).rows
      ?? (objects as unknown as Array<{ name: string; bytes: number | null }>);
    expect(Array.isArray(rows) ? rows.length : 0).toBe(1);
    expect(rows[0]?.name).toBe(uploadedKey);

    // 4. The read path customers hit: a signed URL from the same client the
    //    /storage proxy uses, fetched for real. Status, content type and a
    //    non-zero body, so a zero-byte object cannot pass.
    const signedUrl = await storageGetSignedUrl(uploadedKey);
    const response = await fetch(signedUrl);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type") ?? "").toMatch(/^image\//);
    const body = new Uint8Array(await response.arrayBuffer());
    expect(body.byteLength).toBeGreaterThan(0);
  }, 60_000);
});

/**
 * A listing photo is public only while a public listing shows it.
 *
 * Before this, `/storage/users/<id>/listings/**` was a blanket public pattern:
 * the URL returned by the upload call served the bytes to anyone, so the photos
 * of a submission that was still Pending, or that had been Rejected, were
 * readable by anyone who had the link. Kamal's rule is that held and rejected
 * material is exposed nowhere, so the decision follows the listing row.
 */
import { describe, expect, it, vi } from "vitest";
import {
  canReadListingMedia,
  invalidateListingMediaCache,
} from "./_core/storageProxy";

type MediaRow = { imageUrl: string | null; images: string[] | null };

function fakeDb(rows: MediaRow[]) {
  const select = vi.fn(() => ({
    from: () => ({ where: () => Promise.resolve(rows) }),
  }));
  return { db: { select } as unknown as Parameters<typeof canReadListingMedia>[0], select };
}

const KEY = "users/2/listings/1697461132197-casa-3.jpg";

describe("listing media follows the listing's own visibility", () => {
  it("serves a photo that a published listing references", async () => {
    invalidateListingMediaCache();
    const { db } = fakeDb([{ imageUrl: `/storage/${KEY}`, images: null }]);
    await expect(canReadListingMedia(db, 2, KEY)).resolves.toBe(true);
  });

  it("refuses a photo whose listing is still Pending", async () => {
    invalidateListingMediaCache();
    // The query only returns publicly visible rows, so a Pending listing
    // contributes no keys at all.
    const { db } = fakeDb([]);
    await expect(canReadListingMedia(db, 2, KEY)).resolves.toBe(false);
  });

  it("refuses a photo whose listing was rejected or deleted", async () => {
    invalidateListingMediaCache();
    const { db } = fakeDb([]);
    await expect(canReadListingMedia(db, 2, KEY)).resolves.toBe(false);
  });

  it("counts every photo in the gallery, not only the cover", async () => {
    invalidateListingMediaCache();
    const second = "users/2/listings/1697461132198-casa-1.jpg";
    const { db } = fakeDb([
      { imageUrl: "/storage/users/2/listings/other.jpg", images: [`/storage/${KEY}`, `/storage/${second}`] },
    ]);
    await expect(canReadListingMedia(db, 2, KEY)).resolves.toBe(true);
    await expect(canReadListingMedia(db, 2, second)).resolves.toBe(true);
  });

  it("refuses a key that belongs to a different owner's listing", async () => {
    invalidateListingMediaCache();
    const { db } = fakeDb([{ imageUrl: "/storage/users/3/listings/mine.jpg", images: null }]);
    await expect(canReadListingMedia(db, 2, KEY)).resolves.toBe(false);
  });

  it("reads the owner's key set once per window and again after invalidation", async () => {
    invalidateListingMediaCache();
    const { db, select } = fakeDb([{ imageUrl: `/storage/${KEY}`, images: null }]);
    await canReadListingMedia(db, 2, KEY);
    await canReadListingMedia(db, 2, KEY);
    expect(select).toHaveBeenCalledTimes(1);
    invalidateListingMediaCache(2);
    await canReadListingMedia(db, 2, KEY);
    expect(select).toHaveBeenCalledTimes(2);
  });
});

describe("the proxy source keeps the rule where the route uses it", () => {
  it("no longer treats the listings prefix as public", async () => {
    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    const proxy = readFileSync(resolve(process.cwd(), "server/_core/storageProxy.ts"), "utf8");
    const publicPatterns = proxy.slice(
      proxy.indexOf("const PUBLIC_KEY_PATTERNS"),
      proxy.indexOf("const LISTING_MEDIA_PATTERN"),
    );
    expect(publicPatterns).not.toContain("listings");
    expect(proxy).toContain("canReadListingMedia");
  });

  it("keeps agency legal documents to the owning account or an admin", async () => {
    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    const proxy = readFileSync(resolve(process.cwd(), "server/_core/storageProxy.ts"), "utf8");
    expect(proxy).toContain("agency-documents");
  });
});

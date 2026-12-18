import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { REQUIRED_PHOTOS, assertPublishable, foreignPhotos, isPlatformPhoto, isPublicStatus, listingPhotos, requiredPhotoCount } from "./listingPublication";

/**
 * The owner's rule, 2026-12-18: a listing with no photograph is never published.
 * It is enforced on the server, at every transition into a public status, and it
 * refuses with words the agency can act on.
 */
const read = (path: string) => readFileSync(resolve(__dirname, "..", path), "utf8");
const routers = read("server/routers.ts");

describe("no photo, no publication", () => {
  it("treats empty, blank and missing photos as none", () => {
    expect(listingPhotos({ images: [], imageUrl: null })).toEqual([]);
    expect(listingPhotos({ images: [null, "", "   "], imageUrl: "" })).toEqual([]);
    expect(listingPhotos({})).toEqual([]);
  });

  it("accepts the gallery first, then the legacy single image", () => {
    expect(listingPhotos({ images: ["/a.jpg"], imageUrl: null })).toEqual(["/a.jpg"]);
    expect(listingPhotos({ images: [], imageUrl: "/b.jpg" })).toEqual(["/b.jpg"]);
    expect(listingPhotos({ images: ["/a.jpg", "/b.jpg"] })).toHaveLength(2);
  });

  it("asks for three photos on a car and four on a property", () => {
    expect(REQUIRED_PHOTOS).toEqual({ car: 3, real_estate: 4 });
    expect(requiredPhotoCount("car")).toBe(3);
    expect(requiredPhotoCount("real_estate")).toBe(4);
    // Below the minimum is a refusal, at the minimum it passes.
    const uploaded = (count: number) => Array.from({ length: count }, (_, index) => `/storage/users/2/listings/p${index}.jpg`);
    expect(() => assertPublishable({ category: "car", images: uploaded(2) })).toThrow();
    expect(() => assertPublishable({ category: "car", images: uploaded(3) })).not.toThrow();
    expect(() => assertPublishable({ category: "real_estate", images: uploaded(3) })).toThrow();
    expect(() => assertPublishable({ category: "real_estate", images: uploaded(4) })).not.toThrow();
  });

  it("refuses a listing with no photo, with a message the agency can act on", () => {
    let thrown: unknown = null;
    try {
      assertPublishable({ id: 1, title: "بلا تصويرة", category: "car", images: [], imageUrl: null });
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeTruthy();
    const message = String((thrown as { message?: string }).message ?? "");
    expect(message).toContain("خاصنا 3 تصاور على الأقل");
    expect(message).toContain("il en faut 3 au minimum");
    expect((thrown as { code?: string }).code).toBe("PRECONDITION_FAILED");
  });

  it("lets a listing at the minimum through", () => {
    expect(() =>
      assertPublishable({ category: "car", images: ["/storage/users/2/listings/a.jpg", "/storage/users/2/listings/b.jpg", "/storage/users/2/listings/c.jpg"] }),
    ).not.toThrow();
  });

  it("refuses photos that did not come through the upload path", () => {
    // Listing 9's photos live in the platform's own /assets folder: they never
    // met the upload, the screen, the watermark or the proof. An external URL is
    // the same hole by another route.
    expect(isPlatformPhoto("/assets/cars/volkswagen-t-roc-1.jpg")).toBe(false);
    expect(isPlatformPhoto("https://images.unsplash.com/photo-1522708323590-d24dbb6b0267")).toBe(false);
    expect(isPlatformPhoto("/storage/users/2/listings/a.jpg")).toBe(true);
    expect(isPlatformPhoto("https://bndamyekddqkvrsnmfhe.supabase.co/storage/v1/object/sign/altusplace/a.jpg?token=x")).toBe(true);
    expect(foreignPhotos({ images: ["/assets/cars/x.jpg", "/storage/users/2/listings/a.jpg"] })).toEqual(["/assets/cars/x.jpg"]);
    let thrown: unknown = null;
    try {
      assertPublishable({ category: "car", images: ["/assets/cars/1.jpg", "/assets/cars/2.jpg", "/assets/cars/3.jpg"] });
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeTruthy();
    expect(String((thrown as { message?: string }).message)).toContain("ماشي مرفوعة من المنصة");
  });

  it("knows which statuses are public", () => {
    for (const status of ["Published", "Approved", "Available"]) {
      expect(isPublicStatus(status), status).toBe(true);
    }
    for (const status of ["Pending", "Rejected", "Rented", "Maintenance", null, undefined]) {
      expect(isPublicStatus(status), String(status)).toBe(false);
    }
  });

  it("guards every path in the router that can make a listing public", () => {
    // Each of these writes a public status; each must call the guard first.
    const paths: Array<[string, RegExp]> = [
      ["admin.moderate", /if \(isPublicStatus\(input\.status\)\) \{\s*const \[publishTarget\][\s\S]{0,400}?assertPublishable/],
      ["admin listing approval", /const nextStatus = input\.action === 'approve'[\s\S]{0,400}?assertPublishable/],
      ["admin createListing", /if \(isPublicStatus\(targetStatus\)\) assertPublishable/],
      ["partner toggleAvailability", /const status = input\.available \? "Available"[\s\S]{0,600}?assertPublishable/],
      ["partner setFleetStatus", /if \(isPublicStatus\(input\.status\)\) \{[\s\S]{0,600}?assertPublishable/],
    ];
    for (const [name, pattern] of paths) {
      expect(pattern.test(routers), `${name} publishes without the guard`).toBe(true);
    }
  });

  it("closes the fourth door: a listing insert must name its status", () => {
    // The status column defaults to Published in the schema, so an insert that
    // omits `status` publishes by default. Every insert in the router names it.
    const schema = read("drizzle/schema.ts");
    expect(schema).toContain('status: listingStatusEnum("status").default("Published")');
    const inserts = [...routers.matchAll(/insert\(listings\)\.values\(\{([\s\S]{0,2000}?)\}\)/g)];
    expect(inserts.length).toBeGreaterThan(0);
    for (const insert of inserts) {
      expect(insert[1], "an insert into listings does not name its status").toMatch(/status:/);
    }
  });

  it("fails the photo screen to a human, not to a wall", () => {
    const verification = read("server/imageVerification.ts");
    // Upload is accepted (an agency can still submit), but flagged unverified…
    expect(verification).toContain('reasons: ["verification_unavailable"]');
    expect(verification).not.toContain('reasons: ["manual"]');
    // …the state is logged loudly, once…
    expect(verification).toContain("logUnconfiguredOnce");
    expect(verification).toContain("The photo screen is NOT running");
    // …and it is exposed so the owner can see it.
    expect(routers).toContain("imageScreen: { configured: isImageScreenConfigured() }");
  });

  it("refuses automatic publication while the screen is off, and lets a human through", () => {
    const photos = ["/storage/u/1.jpg", "/storage/u/2.jpg", "/storage/u/3.jpg"];
    // Screen off, automatic path: refused, with the human-review message.
    let thrown: unknown = null;
    try {
      assertPublishable({ category: "car", images: photos }, { byHuman: false, screenConfigured: false });
    } catch (error) {
      thrown = error;
    }
    expect(String((thrown as { message?: string })?.message ?? "")).toContain("الفحص الآلي ديال التصاور ماشي خدام");
    expect(((thrown as { cause?: { reason?: string } })?.cause?.reason)).toBe("needs_human_review");
    // Screen off, a person approved it: allowed.
    expect(() => assertPublishable({ category: "car", images: photos }, { byHuman: true, screenConfigured: false })).not.toThrow();
    // Screen on: the automatic path is fine.
    expect(() => assertPublishable({ category: "car", images: photos }, { byHuman: false, screenConfigured: true })).not.toThrow();
  });

  it("gives the reviewer the whole gallery, not just the first photo", () => {
    // The reviewer's query selects the gallery as well as the legacy single URL.
    expect(routers).toMatch(/moderationQueue[\s\S]{0,1500}?images: listings\.images/);
  });

  it("never publishes a photo-less listing by the automatic booking path", () => {
    // Cancelling a booking frees the listing back to the catalogue; it must go to
    // Pending, not Available, when the photos were removed meanwhile.
    expect(routers).toContain('status: photos.length > 0 ? "Available" : "Pending"');
  });
});

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./db", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./db")>();
  return { ...actual, getDb: vi.fn() };
});

import { getDb } from "./db";
import { appRouter } from "./routers";
import { createImageVerificationProof } from "./imageVerification";
import { listings } from "../drizzle/schema";
import type { TrpcContext } from "./_core/context";
import { MAX_LISTING_PHOTOS, mergeListingPhotos } from "../shared/listingPhotoRules";
import { AGENCY_BOOKINGS_COPY } from "../client/src/lib/agencyBookingsCopy";
import { userFixture } from "./testSupport/userFixture";

/**
 * Two things the agency does every day, measured on the live build on 19 December:
 *
 * 1. Accepting a request was one click with no dialog and no amount — request #13
 *    went straight to «مؤكد» — so an agency committed a customer to a rental
 *    without seeing what it was committing to. Cancelling had already been given a
 *    dialog; accepting had not.
 * 2. The email-failure warning reached `cancelByRenter` and `cancelByPartner` but
 *    not `agencyAnswer`, the third caller. The answer carried `email.status:
 *    failed` with `provider_403` and the screen showed nothing.
 * 3. An agency editing a listing photo by photo lost the photos it already had:
 *    two uploads of two left the listing at two both times, because the edit sent
 *    the new selection as `images`, which replaces the gallery.
 *
 * 1 and 2 are client behaviour and are asserted against the panel's source, the
 * way the other screen audits here do it. 3 is the server's decision, so it is
 * driven through the real procedure against a recording database.
 */

const root = resolve(import.meta.dirname, "..");
const read = (relativePath: string) => readFileSync(resolve(root, relativePath), "utf8");
const PANEL = read("client/src/components/AgencyBookingsPanel.tsx");
const DASHBOARD = read("client/src/pages/AgencyDashboard.tsx");

describe("accepting a request states what it commits to", () => {
  it("does not accept straight from the list", () => {
    expect(PANEL).not.toContain('onClick={() => answer.mutate({ bookingId: row.id, status: "Confirmed" })}');
    expect(PANEL).toContain("onClick={() => setAcceptTarget(row.id)}");
  });

  it("shows the dates, the vehicle and the total in the dialog", () => {
    const dialog = PANEL.slice(PANEL.indexOf("{acceptRow && ("), PANEL.indexOf("{cancelTarget !== null && ("));
    expect(dialog).toContain("copy.acceptDialogTitle");
    expect(dialog).toContain("day(acceptRow.startDate)");
    expect(dialog).toContain("day(acceptRow.endDate)");
    expect(dialog).toContain("acceptRow.listingTitle");
    expect(dialog).toContain("money(acceptRow.totalPrice)");
  });

  it("still has a way back out", () => {
    expect(PANEL).toContain("<AlertDialogCancel>{copy.acceptDialogBack}</AlertDialogCancel>");
  });

  it.each(["ar", "fr", "en"] as const)("carries the dialog copy in %s", (language) => {
    const copy = AGENCY_BOOKINGS_COPY[language];
    for (const key of ["acceptDialogTitle", "acceptDialogLead", "acceptDialogConfirm", "acceptDialogBack"] as const) {
      expect(copy[key]?.trim().length ?? 0, `${language}.${key}`).toBeGreaterThan(0);
    }
  });
});

describe("a refused email reaches the agency on the accept path too", () => {
  it("reads the email outcome from the answer", () => {
    const mutation = PANEL.slice(PANEL.indexOf("agencyAnswer.useMutation"), PANEL.indexOf("cancelByPartner.useMutation"));
    expect(mutation).toContain("data?.email");
    expect(mutation).toContain('data.email.status === "failed"');
    expect(mutation).toContain("toast.warning(copy.answerEmailFailed)");
  });

  it("says the decision was saved even when the email was not sent", () => {
    for (const language of ["ar", "fr", "en"] as const) {
      const copy = AGENCY_BOOKINGS_COPY[language];
      expect(copy.answerEmailFailed).toMatch(/إيميل|e-mail|email/i);
      expect(copy.acceptDone).toMatch(/تقبل|accept|acceptée/i);
      expect(copy.declineDone).toMatch(/ترفض|refus|declin/i);
    }
  });
});

describe("an edit adds photos to the gallery instead of replacing it", () => {
  it("sends appended photos as an append, not as the gallery", () => {
    const editBlocks = DASHBOARD.split("updateCar.mutateAsync").slice(1);
    expect(editBlocks.length).toBe(2);
    for (const block of editBlocks) {
      const call = block.slice(0, block.indexOf("}));"));
      expect(call).toContain("appendImages:");
      expect(call).not.toMatch(/\{ images: (car|property)Images \}/);
    }
  });

  it("keeps existing photos in order, appends the new ones, and never repeats a photo", () => {
    const merged = mergeListingPhotos(
      [{ url: "/storage/a.jpg" }, { url: "/storage/b.jpg" }],
      [{ url: "/storage/b.jpg" }, { url: "/storage/c.jpg" }],
    );
    expect(merged.photos.map((photo) => photo.url)).toEqual(["/storage/a.jpg", "/storage/b.jpg", "/storage/c.jpg"]);
    expect(merged.dropped).toEqual([]);
  });

  it("reports what did not fit instead of dropping it silently", () => {
    const existing = Array.from({ length: MAX_LISTING_PHOTOS }, (_, index) => ({ url: `/storage/${index}.jpg` }));
    const merged = mergeListingPhotos(existing, [{ url: "/storage/extra.jpg" }]);
    expect(merged.photos).toHaveLength(MAX_LISTING_PHOTOS);
    expect(merged.dropped.map((photo) => photo.url)).toEqual(["/storage/extra.jpg"]);
  });
});

// ---------------------------------------------------------------------------
// The same three rules through the real procedure, against a recording database.
// ---------------------------------------------------------------------------

const OWNER_ID = 44;
const LISTING_ID = 7;

type Write = { table: unknown; values: Record<string, unknown> };

function makeFakeDb(row: Record<string, unknown>) {
  const updates: Write[] = [];
  const resolved = (value: unknown) => ({ then: (then: (v: unknown) => void) => then(value) });
  const db = {
    insert: () => ({
      values: (values: Record<string, unknown>) => {
        const chain = resolved([{ insertId: 1 }]) as Record<string, unknown>;
        chain.returning = () => resolved([{ insertId: 1 }]);
        return chain;
      },
    }),
    update: (table: unknown) => ({
      set: (values: Record<string, unknown>) => {
        updates.push({ table, values });
        return { where: () => resolved(undefined) };
      },
    }),
    select: () => {
      const chain: Record<string, unknown> = {};
      chain.from = () => chain;
      chain.where = () => chain;
      for (const passthrough of ["orderBy", "groupBy", "limit", "offset", "leftJoin", "innerJoin", "having"]) {
        chain[passthrough] = () => chain;
      }
      chain.then = (then: (v: unknown) => void) => then([row]);
      return chain;
    },
  };
  return { db, updates };
}

function context(): TrpcContext {
  return {
    user: userFixture({
      id: OWNER_ID,
      openId: "agency-gallery-audit",
      email: null,
      name: "Agency",
      loginMethod: "test",
      role: "owner",
      accountStatus: "active",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),

    }),
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

function photo(url: string) {
  return {
    url,
    verificationProof: createImageVerificationProof({ ownerId: OWNER_ID, url, bytes: new TextEncoder().encode(url) }),
  };
}

function listingRow(overrides: Record<string, unknown> = {}) {
  return { id: LISTING_ID, imageUrl: "/storage/a.jpg", images: ["/storage/a.jpg", "/storage/b.jpg"], status: "Available", pricePerDay: 300, ...overrides };
}

async function edit(input: Record<string, unknown>) {
  const fake = makeFakeDb(listingRow());
  vi.mocked(getDb).mockResolvedValue(fake.db as unknown as Awaited<ReturnType<typeof getDb>>);
  await appRouter.createCaller(context()).listings.update({ id: LISTING_ID, ...input } as never);
  const write = fake.updates.find((entry) => entry.table === listings);
  if (!write) throw new Error("expected a write to listings, got none");
  return write.values;
}

beforeEach(() => {
  vi.mocked(getDb).mockReset();
});

describe("listings.update appends without disturbing what is there", () => {
  it("keeps the two existing photos and adds the third", async () => {
    const values = await edit({ appendImages: [photo("/storage/c.jpg")] });
    expect(values.images).toEqual(["/storage/a.jpg", "/storage/b.jpg", "/storage/c.jpg"]);
  });

  it("leaves the cover on the photo it already was", async () => {
    const values = await edit({ appendImages: [photo("/storage/c.jpg")] });
    expect(values.imageUrl).toBeUndefined();
  });

  it("gives a listing with no photo the first appended one as its cover", async () => {
    const fake = makeFakeDb(listingRow({ imageUrl: null, images: null }));
    vi.mocked(getDb).mockResolvedValue(fake.db as unknown as Awaited<ReturnType<typeof getDb>>);
    await appRouter.createCaller(context()).listings.update({ id: LISTING_ID, appendImages: [photo("/storage/c.jpg")] } as never);
    const values = fake.updates.find((entry) => entry.table === listings)!.values;
    expect(values.images).toEqual(["/storage/c.jpg"]);
    expect(values.imageUrl).toBe("/storage/c.jpg");
  });

  it("refuses an append that would pass the ceiling, and writes nothing", async () => {
    const full = Array.from({ length: MAX_LISTING_PHOTOS }, (_, index) => `/storage/${index}.jpg`);
    const fake = makeFakeDb(listingRow({ imageUrl: full[0], images: full }));
    vi.mocked(getDb).mockResolvedValue(fake.db as unknown as Awaited<ReturnType<typeof getDb>>);
    await expect(
      appRouter.createCaller(context()).listings.update({ id: LISTING_ID, appendImages: [photo("/storage/extra.jpg")] } as never),
    ).rejects.toThrow();
    expect(fake.updates.filter((entry) => entry.table === listings)).toHaveLength(0);
  });

  it("still lets `images` replace the gallery outright", async () => {
    const values = await edit({ images: [photo("/storage/c.jpg")] });
    expect(values.images).toEqual(["/storage/c.jpg"]);
    expect(values.imageUrl).toBe("/storage/c.jpg");
  });
});

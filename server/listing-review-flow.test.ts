import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./db", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./db")>();
  return { ...actual, getDb: vi.fn() };
});

// Decisions are asserted on the notification they produce (a rejection without
// a reason reaching the agency, or a "published" message for a listing that did
// not change, are the bugs this file exists to prevent). Running the real
// service would attempt an outbound email from the test process.
vi.mock("./notificationService", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./notificationService")>();
  return {
    ...actual,
    safeNotifyUser: vi.fn(async () => 1),
    alertAdmins: vi.fn(async () => undefined),
  };
});

import { getDb } from "./db";
import { safeNotifyUser, alertAdmins } from "./notificationService";
import { createImageVerificationProof } from "./imageVerification";
import { appRouter } from "./routers";
import { listings } from "../drizzle/schema";
import type { TrpcContext } from "./_core/context";

type Predicate = { column: string; value: unknown };
type Projection = Record<string, unknown>;
type Write = { table: unknown; values: Record<string, unknown> };

/** Every `column = value` comparison inside a drizzle where clause. */
function readPredicates(clause: unknown): Predicate[] {
  const found: Predicate[] = [];
  const scan = (chunks: unknown[]) => {
    for (let i = 0; i < chunks.length; i++) {
      const node = chunks[i] as Record<string, unknown> | undefined;
      if (!node || typeof node !== "object") continue;
      if (Array.isArray(node.queryChunks)) {
        scan(node.queryChunks as unknown[]);
        continue;
      }
      const ctor = (node.constructor as { name?: string } | undefined)?.name ?? "";
      if (!ctor.endsWith("Column")) continue;
      const param = chunks[i + 2] as Record<string, unknown> | undefined;
      const paramCtor = (param?.constructor as { name?: string } | undefined)?.name;
      if (paramCtor === "Param") found.push({ column: String(node.name), value: param?.value });
    }
  };
  const chunks = (clause as { queryChunks?: unknown } | null | undefined)?.queryChunks;
  if (Array.isArray(chunks)) scan(chunks);
  return found;
}

type SelectHandler = (input: { table: unknown; projection: Projection; predicates: Predicate[] }) => unknown[];

const INSERT_ID = 4242;
const OWNER_ID = 44;
const LISTING_ID = 7;
const IMAGE_URL = "https://example.com/duster.jpg";

function makeFakeDb(selectRows: SelectHandler) {
  const inserts: Write[] = [];
  const updates: Write[] = [];
  const resolved = (value: unknown) => ({ then: (resolve: (v: unknown) => void) => resolve(value) });

  const db = {
    insert: (table: unknown) => ({
      values: (values: Record<string, unknown>) => {
        inserts.push({ table, values });
        const chain = resolved([{ insertId: INSERT_ID }]) as Record<string, unknown>;
        chain.returning = () => resolved([{ insertId: INSERT_ID }]);
        return chain;
      },
    }),
    update: (table: unknown) => ({
      set: (values: Record<string, unknown>) => {
        updates.push({ table, values });
        return { where: () => resolved(undefined) };
      },
    }),
    select: (projection: Projection = {}) => {
      let table: unknown = null;
      let predicates: Predicate[] = [];
      const chain: Record<string, unknown> = {};
      chain.from = (t: unknown) => {
        table = t;
        return chain;
      };
      chain.where = (clause?: unknown) => {
        predicates = readPredicates(clause);
        return chain;
      };
      for (const passthrough of ["orderBy", "groupBy", "limit", "offset", "leftJoin", "innerJoin", "having"]) {
        chain[passthrough] = () => chain;
      }
      chain.then = (resolve: (v: unknown) => void) => resolve(selectRows({ table, projection, predicates }));
      return chain;
    },
  };

  return { db, inserts, updates };
}

function useDb(fake: ReturnType<typeof makeFakeDb>) {
  vi.mocked(getDb).mockResolvedValue(fake.db as unknown as Awaited<ReturnType<typeof getDb>>);
}

function context(role: "owner" | "admin" | "SUPER_ADMIN" | "user"): TrpcContext {
  return {
    user: {
      id: role === "owner" ? OWNER_ID : 9,
      openId: `${role}-listing-review-test`,
      email: null,
      name: "Agency",
      loginMethod: "test",
      role,
      accountStatus: "active",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

const caller = (role: "owner" | "admin" | "SUPER_ADMIN" | "user") => appRouter.createCaller(context(role));

const listingWrite = (updates: Write[]) => {
  const write = updates.find((entry) => entry.table === listings);
  if (!write) throw new Error("expected a write to listings, got none");
  return write.values;
};

beforeEach(() => {
  vi.mocked(safeNotifyUser).mockClear();
  vi.mocked(alertAdmins).mockClear();
});

/**
 * THE GATE.
 *
 * "Available" is a public status. Before these guards, an agency could publish
 * its own unreviewed submission by flipping availability: the review queue only
 * reads Pending, so the listing would leave the queue and appear in the catalog
 * without the owner ever seeing it.
 */
describe("an agency cannot publish its own unreviewed listing", () => {
  it("refuses to change fleet status while the submission is Pending", async () => {
    const fake = makeFakeDb(() => [{ id: LISTING_ID, status: "Pending" }]);
    useDb(fake);

    await expect(
      caller("owner").listings.setFleetStatus({ listingId: LISTING_ID, status: "Available" }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    expect(fake.updates.filter((entry) => entry.table === listings)).toHaveLength(0);
  });

  it("refuses to change availability while the submission is Pending", async () => {
    const fake = makeFakeDb(() => [{ id: LISTING_ID, status: "Pending" }]);
    useDb(fake);

    await expect(
      caller("owner").listings.toggleAvailability({ listingId: LISTING_ID, available: true }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    expect(fake.updates.filter((entry) => entry.table === listings)).toHaveLength(0);
  });

  it("refuses both doors on a Rejected listing too", async () => {
    const fake = makeFakeDb(() => [{ id: LISTING_ID, status: "Rejected" }]);
    useDb(fake);

    await expect(
      caller("owner").listings.setFleetStatus({ listingId: LISTING_ID, status: "Available" }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(
      caller("owner").listings.toggleAvailability({ listingId: LISTING_ID, available: true }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("still lets an approved agency mark a car as booked or in maintenance", async () => {
    const fake = makeFakeDb(() => [{ id: LISTING_ID, status: "Approved" }]);
    useDb(fake);

    const result = await caller("owner").listings.setFleetStatus({ listingId: LISTING_ID, status: "Maintenance" });

    expect(result.status).toBe("Maintenance");
    expect(result.review.review).toBe("approved");
    // Approved but not in the catalog: the dashboard has to say so.
    expect(result.review.publiclyVisible).toBe(false);
    expect(listingWrite(fake.updates).status).toBe("Maintenance");
  });
});

describe("an edit never moves the review state on its own", () => {
  it("keeps a Rejected listing rejected until the agency explicitly resubmits", async () => {
    const fake = makeFakeDb(() => [{ id: LISTING_ID, imageUrl: IMAGE_URL, status: "Rejected", pricePerDay: 400 }]);
    useDb(fake);

    const result = await caller("owner").listings.update({ id: LISTING_ID, title: "Dacia Duster 2021" });

    expect(result.status).toBe("Rejected");
    expect(result.review.review).toBe("rejected");
    expect(listingWrite(fake.updates).status).toBe("Rejected");
    expect(listingWrite(fake.updates).reviewSubmittedAt).toBeUndefined();
  });

  it("re-queues a Rejected listing when the agency asks to resubmit", async () => {
    const fake = makeFakeDb(() => [{ id: LISTING_ID, imageUrl: IMAGE_URL, status: "Rejected", pricePerDay: 400 }]);
    useDb(fake);

    const result = await caller("owner").listings.update({ id: LISTING_ID, title: "Dacia Duster 2021", resubmit: true });

    const write = listingWrite(fake.updates);
    expect(result.status).toBe("Pending");
    expect(write.status).toBe("Pending");
    expect(write.reviewSubmittedAt).toBeInstanceOf(Date);
    expect(write.reviewedAt).toBeNull();
    expect(write.reviewNotes).toBeNull();
    expect(alertAdmins).toHaveBeenCalledTimes(1);
  });

  it("refuses a resubmit that is not a rejected listing", async () => {
    const fake = makeFakeDb(() => [{ id: LISTING_ID, imageUrl: IMAGE_URL, status: "Approved", pricePerDay: 400 }]);
    useDb(fake);

    await expect(
      caller("owner").listings.update({ id: LISTING_ID, title: "Dacia Duster 2021", resubmit: true }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(fake.updates.filter((entry) => entry.table === listings)).toHaveLength(0);
  });

  it("does not turn an approved-but-booked car into a published one", async () => {
    // The old code promoted every non-Pending/non-Rejected row to "Published" on
    // any edit, which silently put a car back in the catalog mid-rental.
    const fake = makeFakeDb(() => [{ id: LISTING_ID, imageUrl: IMAGE_URL, status: "Rented", pricePerDay: 400 }]);
    useDb(fake);

    await caller("owner").listings.update({ id: LISTING_ID, title: "Dacia Duster 2021" });

    expect(listingWrite(fake.updates).status).toBe("Rented");
  });
});

describe("what the agency is told when it submits", () => {
  it("creates the listing as Pending, stamps the submission time, and says so", async () => {
    const fake = makeFakeDb(() => []);
    useDb(fake);

    const result = await caller("owner").listings.create({
      title: "Dacia Duster",
      category: "car",
      pricePerDay: 400,
      imageUrl: IMAGE_URL,
      imageVerificationProof: createImageVerificationProof({
        ownerId: OWNER_ID,
        url: IMAGE_URL,
        bytes: Buffer.from("duster-image-bytes"),
      }),
      city: "Casablanca",
    });

    const inserted = fake.inserts.find((entry) => entry.table === listings);
    expect(inserted?.values.status).toBe("Pending");
    expect(inserted?.values.reviewSubmittedAt).toBeInstanceOf(Date);
    expect(result.status).toBe("Pending");
    expect(result.review.review).toBe("pending");
    expect(result.review.publiclyVisible).toBe(false);
  });
});

/**
 * The owner's queue.
 */
describe("the owner's review queue", () => {
  const pendingRow = {
    id: LISTING_ID,
    title: "Dacia Duster",
    description: "سيارة نظيفة",
    category: "car",
    city: "Casablanca",
    pricePerDay: 400,
    pricePerMonth: null,
    currency: "MAD",
    imageUrl: IMAGE_URL,
    images: [IMAGE_URL, "https://example.com/back.jpg"],
    status: "Pending",
    officeType: null,
    rentalPeriod: "daily",
    rooms: 0,
    propertyType: null,
    amenities: null,
    fuelType: "ديزل",
    transmission: "يدوي (عادي)",
    depositAmount: 5000,
    franchiseAmount: 5000,
    mileagePolicy: "limited",
    mileageKmPerDay: 200,
    fuelPolicy: "full_to_full",
    minDriverAge: 21,
    minLicenceYears: 1,
    cancellationPolicy: "flexible",
    confirmationMode: "request",
    availability: null,
    createdAt: new Date(Date.now() - 50 * 3_600_000),
    reviewSubmittedAt: new Date(Date.now() - 48 * 3_600_000),
    ownerId: OWNER_ID,
    ownerName: "Youssef",
    ownerEmail: "agency@example.com",
    ownerCreatedAt: new Date("2026-01-05T00:00:00Z"),
    ownerAccountStatus: "active",
    ownerKycStatus: "verified",
    agencyName: "Deroua Cars",
    agencyPhone: "+212600000000",
    agencyEmail: "contact@deroua-cars.example",
    agencyAddress: "Deroua, Nouaceur",
    agencyWebsite: null,
    agencyHours: null,
    commercialRegister: "RC-12345",
  };

  function queueDb() {
    return makeFakeDb(({ table, projection, predicates }) => {
      if (table === listings) {
        if (predicates.some((entry) => entry.column === "status" && entry.value === "Pending")) {
          // The count() read asks for `{ value }`; the row read asks for columns.
          if ("value" in projection) return [{ value: 1 }];
          return [pendingRow];
        }
        // The measured review time reads decided rows: reviewedAt, reviewSubmittedAt, createdAt.
        return [
          {
            reviewedAt: new Date("2026-12-10T12:00:00Z"),
            reviewSubmittedAt: new Date("2026-12-10T06:00:00Z"),
            createdAt: new Date("2026-12-10T06:00:00Z"),
          },
        ];
      }
      if (table) return [{ email: "agency@example.com" }];
      return [];
    });
  }

  it("is closed to a renter", async () => {
    useDb(queueDb());
    await expect(caller("user").admin.listingReview.queue({ limit: 20 })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("gives the owner the agency, the photos and the wait, not just a title", async () => {
    useDb(queueDb());

    const result = await caller("admin").admin.listingReview.queue({ limit: 20 });

    expect(result.available).toBe(true);
    expect(result.counts.pending).toBe(1);
    expect(result.items).toHaveLength(1);
    const item = result.items[0]!;
    // The registration details the decision turns on.
    expect(item.agencyName).toBe("Deroua Cars");
    expect(item.commercialRegister).toBe("RC-12345");
    expect(item.agencyPhone).toBe("+212600000000");
    expect(item.ownerKycStatus).toBe("verified");
    expect(item.ownerCreatedAt).toBeInstanceOf(Date);
    // Every photo, not only the cover.
    expect(item.images).toEqual([IMAGE_URL, "https://example.com/back.jpg"]);
    // The wait, measured from the submission rather than the row creation.
    expect(item.waitingHours).toBeGreaterThanOrEqual(47);
    // And the descriptor the badge renders.
    expect(item.review.review).toBe("pending");
    expect(item.review.publiclyVisible).toBe(false);
  });

  it("reports the measured review time from real decisions", async () => {
    useDb(queueDb());

    const result = await caller("admin").admin.listingReview.queue({ limit: 20 });

    expect(result.reviewInfo.sampleSize).toBe(1);
    expect(result.reviewInfo.medianReviewHours).toBe(6);
    expect(result.reviewInfo.pendingCount).toBe(1);
  });

  it("is available to a SUPER_ADMIN as well as an admin", async () => {
    useDb(queueDb());
    const result = await caller("SUPER_ADMIN").admin.listingReview.queue({ limit: 20 });
    expect(result.available).toBe(true);
  });
});

describe("the owner's decision", () => {
  function decisionDb(before: Record<string, unknown>) {
    return makeFakeDb(({ table }) => (table === listings ? [before] : [{ email: "agency@example.com" }]));
  }

  it("publishes immediately on approval and tells the agency", async () => {
    const fake = decisionDb({ status: "Pending", isFeatured: false, title: "Dacia Duster", ownerId: OWNER_ID });
    useDb(fake);

    const result = await caller("admin").admin.moderateListing({ listingId: LISTING_ID, status: "Published" });

    const write = listingWrite(fake.updates);
    expect(write.status).toBe("Published");
    expect(write.reviewedAt).toBeInstanceOf(Date);
    expect(write.reviewNotes).toBeNull();
    expect(result.review.publiclyVisible).toBe(true);
    expect(safeNotifyUser).toHaveBeenCalledTimes(1);
    expect(vi.mocked(safeNotifyUser).mock.calls[0]![0]).toMatchObject({
      userId: OWNER_ID,
      type: "listing_approved",
      href: "/agency-dashboard",
    });
  });

  it("requires a reason to reject", async () => {
    const fake = decisionDb({ status: "Pending", isFeatured: false, title: "Dacia Duster", ownerId: OWNER_ID });
    useDb(fake);

    await expect(
      caller("admin").admin.moderateListing({ listingId: LISTING_ID, status: "Rejected" }),
    ).rejects.toBeTruthy();
    expect(fake.updates.filter((entry) => entry.table === listings)).toHaveLength(0);
  });

  it("stores the rejection reason and sends it to the agency", async () => {
    const fake = decisionDb({ status: "Pending", isFeatured: false, title: "Dacia Duster", ownerId: OWNER_ID });
    useDb(fake);

    const reason = "صورتان مأخوذتان من الإنترنت";
    const result = await caller("admin").admin.moderateListing({ listingId: LISTING_ID, status: "Rejected", reason });

    const write = listingWrite(fake.updates);
    expect(write.status).toBe("Rejected");
    expect(write.reviewNotes).toBe(reason);
    expect(result.reviewNotes).toBe(reason);
    const notice = vi.mocked(safeNotifyUser).mock.calls[0]![0];
    expect(notice.type).toBe("listing_rejected");
    expect(notice.message).toContain(reason);
  });

  it("does not announce a publish when only the featured flag changed", async () => {
    const fake = decisionDb({ status: "Published", isFeatured: false, title: "Dacia Duster", ownerId: OWNER_ID });
    useDb(fake);

    await caller("admin").admin.moderateListing({ listingId: LISTING_ID, status: "Published", isFeatured: true });

    expect(listingWrite(fake.updates).isFeatured).toBe(true);
    expect(listingWrite(fake.updates).reviewedAt).toBeUndefined();
    expect(safeNotifyUser).not.toHaveBeenCalled();
  });
});

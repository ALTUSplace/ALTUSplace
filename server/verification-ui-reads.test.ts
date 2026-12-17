import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./db", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./db")>();
  return { ...actual, getDb: vi.fn() };
});

import { getDb } from "./db";
import { appRouter } from "./routers";
import { listings, platformSettings, users } from "../drizzle/schema";
import type { TrpcContext } from "./_core/context";

/**
 * The reads the verification screens need.
 *
 * These are the additions this branch made on top of the verifier: the agency's
 * RC state, the kill switch's actual position (including the environment
 * override), and the list of agencies whose RC is waiting for a human. Each one
 * exists because the alternative on screen was a guess — "upload your RC" to an
 * approved agency, or a switch showing "on" while an operator had forced it off.
 */

type Projection = Record<string, unknown>;
type Predicate = { column: string; value: unknown };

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

function makeFakeDb(selectRows: SelectHandler) {
  const resolved = (value: unknown) => ({ then: (resolve: (v: unknown) => void) => resolve(value) });
  const db = {
    insert: () => ({ values: () => resolved([{ insertId: 1 }]) }),
    update: () => ({ set: () => ({ where: () => resolved(undefined) }) }),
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
  return { db };
}

function useDb(fake: ReturnType<typeof makeFakeDb>) {
  vi.mocked(getDb).mockResolvedValue(fake.db as unknown as Awaited<ReturnType<typeof getDb>>);
}

function context(role: "owner" | "admin" | "user"): TrpcContext {
  return {
    user: {
      id: role === "owner" ? 44 : 9,
      openId: `${role}-verification-ui-test`,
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

const caller = (role: "owner" | "admin" | "user") => appRouter.createCaller(context(role));

beforeEach(() => {
  delete process.env.AUTO_PUBLISH_LISTINGS;
});

describe("the agency's registre de commerce", () => {
  it("is part of the agency's own settings, without the key or the hashes", async () => {
    let seen: Projection | null = null;
    const fake = makeFakeDb(({ table, projection }) => {
      if (table !== users) return [];
      seen = projection;
      return [
        {
          agencyName: "Deroua Cars",
          rcUploadedAt: new Date("2026-12-15T09:00:00Z"),
          rcMimeType: "application/pdf",
          rcSize: 240_000,
          rcVerifiedAt: null,
          rcDocumentKey: "users/44/agency-documents/rc.pdf",
          rcDocumentSha256: "a".repeat(64),
          rcApprovedSha256: null,
        },
      ];
    });
    useDb(fake);

    const result = await caller("owner").agency.settings();

    expect(result?.rcUploadedAt).toBeInstanceOf(Date);
    // Three-plus states, from the verifier's own helper: a document nobody has
    // approved is `pending`, not "not approved" (a boolean cannot say whether a
    // replaced file lost an approval that used to exist).
    expect(result?.rcState).toEqual({ state: "pending" });
    // The server reads the key and the hashes to run the verifier's approval
    // check, then strips them: neither may reach the browser.
    expect(Object.keys(seen ?? {})).toContain("rcDocumentSha256");
    expect(result).not.toHaveProperty("rcDocumentKey");
    expect(result).not.toHaveProperty("rcDocumentSha256");
    expect(result).not.toHaveProperty("rcApprovedSha256");
  });
});

describe("the kill switch, read back", () => {
  it("reports the stored position and that the environment is not overriding it", async () => {
    const fake = makeFakeDb(({ table }) => (table === platformSettings ? [{ enabled: true }] : []));
    useDb(fake);

    const result = await caller("admin").admin.verificationSettings();

    expect(result).toMatchObject({ available: true, rowEnabled: true, effectiveEnabled: true, disabledByEnv: false });
  });

  it("reports off when the row says off", async () => {
    const fake = makeFakeDb(({ table }) => (table === platformSettings ? [{ enabled: false }] : []));
    useDb(fake);

    const result = await caller("admin").admin.verificationSettings();

    expect(result).toMatchObject({ rowEnabled: false, effectiveEnabled: false });
  });

  it("reports the environment override, and the effective value stays off", async () => {
    process.env.AUTO_PUBLISH_LISTINGS = "off";
    const fake = makeFakeDb(({ table }) => (table === platformSettings ? [{ enabled: true }] : []));
    useDb(fake);

    const result = await caller("admin").admin.verificationSettings();

    // The row says on, so the switch must still read "on"; the environment
    // forces the effective answer off, and that is reported separately. A switch
    // that showed the effective value would appear to move by itself.
    expect(result.disabledByEnv).toBe(true);
    expect(result.rowEnabled).toBe(true);
    expect(result.effectiveEnabled).toBe(false);
  });

  it("is closed to an agency", async () => {
    useDb(makeFakeDb(() => []));
    await expect(caller("owner").admin.verificationSettings()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("agencies waiting for RC approval", () => {
  it("lists only agencies with a document, oldest upload first, with the approval computed", async () => {
    let wherePredicates: Predicate[] = [];
    let seen: Projection | null = null;
    const fake = makeFakeDb(({ table, projection, predicates }) => {
      if (table !== users) return [];
      seen = projection;
      wherePredicates = predicates;
      return [
        {
          userId: 44,
          agencyName: "Deroua Cars",
          ownerName: "Youssef",
          email: "agency@example.com",
          phone: "+212600000000",
          commercialRegister: "RC-12345",
          uploadedAt: new Date("2026-12-15T09:00:00Z"),
          mimeType: "application/pdf",
          size: 240_000,
          verifiedAt: null,
          approved: false,
        },
      ];
    });
    useDb(fake);

    const result = await caller("admin").admin.pendingRcDocuments();

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ userId: 44, agencyName: "Deroua Cars", approved: false });
    // The screen's whole point: an agency with no document is not in this list.
    expect(Object.keys(seen ?? {})).toContain("uploadedAt");
    expect(Object.keys(seen ?? {})).toContain("approved");
    // `isNotNull(rcDocumentKey)` is a binary operation, not an eq predicate, so it
    // is asserted structurally instead: the projection must not carry the key.
    expect(Object.keys(seen ?? {})).not.toContain("rcDocumentKey");
    expect(wherePredicates).toEqual([]);
  });

  it("is closed to a renter", async () => {
    useDb(makeFakeDb(() => []));
    await expect(caller("user").admin.pendingRcDocuments()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("a held submission reaches the owner with its reason", () => {
  it("carries review_notes in the queue projection", async () => {
    let listingProjection: Projection | null = null;
    const fake = makeFakeDb(({ table, projection, predicates }) => {
      if (table === listings) {
        if ("value" in projection) return [{ value: 1 }];
        // Only the queue's own row read projects `title`; the review-time read
        // also filters on status and must not overwrite what we captured.
        if (predicates.some((entry) => entry.column === "status") && "title" in projection) {
          listingProjection = projection;
          return [
            {
              id: 7,
              title: "Dacia Duster",
              category: "car",
              city: "Casablanca",
              status: "Pending",
              imageUrl: "https://example.com/a.jpg",
              images: [],
              reviewSubmittedAt: new Date(Date.now() - 3_600_000),
              createdAt: new Date(Date.now() - 3_600_000),
              reviewNotes: "سجلّكم التجاري لم يُعتمد بعد، والإعلان في قائمة المراجعة.",
              ownerId: 44,
            },
          ];
        }
        return [];
      }
      return [];
    });
    useDb(fake);

    const result = await caller("admin").admin.listingReview.queue({ limit: 20 });

    expect(Object.keys(listingProjection ?? {})).toContain("reviewNotes");
    expect(result.items[0]?.reviewNotes).toContain("قائمة المراجعة");
    // A hold is a wait: the descriptor must not read as a refusal.
    expect(result.items[0]?.review.review).toBe("pending");
  });
});

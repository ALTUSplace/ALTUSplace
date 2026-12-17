/**
 * The verifier, driven with fake ports.
 *
 * These tests are the evidence Kamal asked for: a stock photo is refused, a real
 * photo is published, and the difference between them is a check that ran rather
 * than a check that was assumed. Every case here fails closed — the interesting
 * assertion is not only that a good submission publishes but that nothing else
 * does.
 */
import { describe, expect, it, vi } from "vitest";
import sharp from "sharp";
import { redactForAudit, REVIEW_STATUS_BY_DECISION } from "../../shared/listingVerification";
import { PUBLIC_LISTING_STATUSES, describeListingStatus } from "../constants/listingStatuses";
import { verifyListingSubmission, type AgencyProfile, type VerifierDeps } from "./listingVerifier";
import type { PhotoInspection } from "./externalVision";

/** A real JPEG with a gradient, so two of them hash differently. */
async function photoBytes(shift = 0): Promise<Buffer> {
  const width = 1200;
  const height = 900;
  const channels = 3;
  const raw = Buffer.alloc(width * height * channels);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * channels;
      raw[index] = (x + shift) % 256;
      raw[index + 1] = (y + shift) % 256;
      raw[index + 2] = (x + y + shift) % 256;
    }
  }
  return sharp(raw, { raw: { width, height, channels } }).jpeg().toBuffer();
}

const RC_SHA = "a".repeat(64);

function agency(overrides: Partial<AgencyProfile> = {}): AgencyProfile {
  return {
    id: 2,
    name: "Agence Atlas",
    agencyName: "Agence Atlas",
    commercialRegister: "RC 12345 Casablanca",
    agencyCity: "الدار البيضاء",
    agencyPhone: "0522000000",
    whatsappPhone: "212600000000",
    agencyAddress: "12 rue Atlas, Casablanca",
    rcDocument: {
      key: "users/2/agency-documents/rc.pdf",
      mimeType: "application/pdf",
      byteSize: 120_000,
      sha256: RC_SHA,
    },
    rcApprovedAt: new Date("2026-12-01T10:00:00Z"),
    rcApprovedSha256: RC_SHA,
    ...overrides,
  };
}

const REAL_PHOTO: PhotoInspection = {
  status: "inspected",
  observation: {
    isPhotograph: true,
    isStockLike: false,
    isRendering: false,
    isAiGenerated: false,
    hasWatermark: false,
    hasBurnedInContact: false,
    hasOtherBranding: false,
    vehicleVisible: true,
    make: "Dacia",
    model: "Duster",
    bodyType: "SUV",
    color: "grey",
    confidence: 0.93,
    reasons: [],
  },
};

const STOCK_PHOTO: PhotoInspection = {
  status: "inspected",
  observation: { ...REAL_PHOTO.observation, isStockLike: true, confidence: 0.92, reasons: ["studio background"] },
};

function deps(input: {
  bytes?: Buffer[];
  inspection?: PhotoInspection;
  duplicate?: { listingId: number } | null;
} = {}): VerifierDeps & { fingerprints: string[] } {
  const photos = input.bytes ?? [];
  const fingerprints: string[] = [];
  const queue = [...photos];
  return {
    fingerprints,
    loadMedia: vi.fn(async (key: string) => {
      // The RC is a PDF we never read; photos come from the queue in order.
      if (key.includes("agency-documents")) return null;
      const next = queue.shift() ?? (await photoBytes(0));
      return { bytes: next, mimeType: "image/jpeg" };
    }),
    inspectPhoto: vi.fn(async () => input.inspection ?? REAL_PHOTO),
    findDuplicatePhoto: vi.fn(async () => input.duplicate ?? null),
    recordPhotoFingerprint: vi.fn(async (row: { dHash: string }) => {
      fingerprints.push(row.dHash);
    }),
    now: () => new Date("2026-12-17T00:00:00Z"),
  };
}

function submission(overrides: Record<string, unknown> = {}) {
  return {
    id: 501,
    ownerId: 2,
    title: "Dacia Duster 2023 — كراء سيارة SUV بالدار البيضاء",
    description: "سيارة دفع رباعي، ديزل، 5 مقاعد.",
    category: "car",
    city: "الدار البيضاء",
    imageUrl: "/storage/users/2/listings/duster-1.jpg",
    images: null,
    ...overrides,
  };
}

describe("a submission that checks out publishes without a human", () => {
  it("publishes a real photo, an approved RC and a title that matches", async () => {
    const outcome = await verifyListingSubmission(submission(), agency(), deps({ bytes: [await photoBytes(7)] }));
    expect(outcome.decision).toBe("publish");
    expect(outcome.status).toBe("Published");
    expect(outcome.deciding).toEqual([]);
    // Every check ran, and the report carries the passes too.
    const codes = outcome.checks.map((check) => check.code);
    expect(codes).toContain("rc_verified");
    expect(outcome.checks.every((check) => check.verdict === "pass")).toBe(true);
  });
});

describe("a stock photo is refused", () => {
  it("rejects a confident stock image with the reason the agency needs", async () => {
    const outcome = await verifyListingSubmission(
      submission(),
      agency(),
      deps({ bytes: [await photoBytes(3)], inspection: STOCK_PHOTO }),
    );
    expect(outcome.decision).toBe("reject");
    expect(outcome.status).toBe("Rejected");
    expect(outcome.deciding.map((check) => check.code)).toContain("photo_stock");
  });

  it("holds rather than publishes when the model is not sure", async () => {
    const unsure: PhotoInspection = {
      status: "inspected",
      observation: { ...STOCK_PHOTO.observation, confidence: 0.55 },
    };
    const outcome = await verifyListingSubmission(
      submission(),
      agency(),
      deps({ bytes: [await photoBytes(4)], inspection: unsure }),
    );
    expect(outcome.decision).toBe("hold");
    expect(outcome.deciding.map((check) => check.code)).toContain("photo_not_verified");
  });

  it("holds when the photo could not be inspected at all", async () => {
    const outcome = await verifyListingSubmission(
      submission(),
      agency(),
      deps({ bytes: [await photoBytes(5)], inspection: { status: "unavailable", reason: "vision disabled" } }),
    );
    expect(outcome.decision).toBe("hold");
    expect(outcome.status).toBe("Pending");
  });

  it("rejects a photo that another listing already uses", async () => {
    const outcome = await verifyListingSubmission(
      submission(),
      agency(),
      deps({ bytes: [await photoBytes(6)], duplicate: { listingId: 480 } }),
    );
    expect(outcome.decision).toBe("reject");
    expect(outcome.deciding.map((check) => check.code)).toContain("photo_duplicate");
  });
});

describe("the RC is a human decision and nothing publishes past it", () => {
  it("rejects a submission with no RC at all", async () => {
    const outcome = await verifyListingSubmission(
      submission(),
      agency({ rcDocument: null, rcApprovedAt: null, rcApprovedSha256: null }),
      deps({ bytes: [await photoBytes(1)] }),
    );
    expect(outcome.decision).toBe("reject");
    expect(outcome.deciding.map((check) => check.code)).toContain("rc_missing");
  });

  it("holds an agency whose RC Kamal has not approved yet", async () => {
    const outcome = await verifyListingSubmission(
      submission(),
      agency({ rcApprovedAt: null, rcApprovedSha256: null }),
      deps({ bytes: [await photoBytes(2)] }),
    );
    expect(outcome.decision).toBe("hold");
    expect(outcome.deciding.map((check) => check.code)).toContain("rc_pending_review");
  });

  it("holds again when the agency replaces the file that was approved", async () => {
    const outcome = await verifyListingSubmission(
      submission(),
      agency({ rcApprovedSha256: "b".repeat(64) }),
      deps({ bytes: [await photoBytes(8)] }),
    );
    expect(outcome.decision).toBe("hold");
    expect(outcome.deciding.map((check) => check.code)).toContain("rc_pending_review");
  });

  it("never opens the RC document", async () => {
    const spy = deps({ bytes: [await photoBytes(9)] });
    await verifyListingSubmission(submission(), agency(), spy);
    const keys = (spy.loadMedia as unknown as { mock: { calls: string[][] } }).mock.calls.map((call) => call[0]);
    expect(keys.some((key) => key.includes("agency-documents"))).toBe(false);
  });
});

describe("the listing must describe the car in the photo", () => {
  it("rejects a Peugeot 208 whose photo is a copper SUV", async () => {
    const outcome = await verifyListingSubmission(
      submission({ title: "Peugeot 208 2021 — كراء سيارة" }),
      agency(),
      deps({
        bytes: [await photoBytes(11)],
        inspection: {
          status: "inspected",
          observation: {
            ...REAL_PHOTO.observation,
            make: "Dacia",
            model: "Duster",
            bodyType: "SUV",
            color: "copper",
          },
        },
      }),
    );
    expect(outcome.decision).toBe("reject");
    expect(outcome.deciding.map((check) => check.code)).toContain("vehicle_make_mismatch");
  });

  it("holds when no photo establishes which vehicle it is", async () => {
    const outcome = await verifyListingSubmission(
      submission(),
      agency(),
      deps({
        bytes: [await photoBytes(12)],
        inspection: {
          status: "inspected",
          observation: { ...REAL_PHOTO.observation, vehicleVisible: false, make: null, model: null },
        },
      }),
    );
    expect(outcome.decision).toBe("hold");
    expect(outcome.deciding.map((check) => check.code)).toContain("vehicle_uncertain");
  });
});

describe("photo URLs arrive in both shapes", () => {
  it("reads an absolute storage URL as the same photo, not as no photo", async () => {
    const outcome = await verifyListingSubmission(
      submission({
        imageUrl: "https://altusplace.vercel.app/storage/users/2/listings/duster-1.jpg",
      }),
      agency(),
      deps({ bytes: [await photoBytes(21)] }),
    );
    expect(outcome.decision).toBe("publish");
    const present = outcome.checks.find((check) => check.id === "photos_present");
    expect(present?.detail).toBe("1 photo(s)");
  });
});

describe("the boring checks still stop a bad submission", () => {
  it("rejects a submission with no photos", async () => {
    const outcome = await verifyListingSubmission(
      submission({ imageUrl: null, images: null }),
      agency(),
      deps(),
    );
    expect(outcome.decision).toBe("reject");
    expect(outcome.deciding.map((check) => check.code)).toContain("no_photos");
  });

  it("holds a listing in a different city from the agency", async () => {
    const outcome = await verifyListingSubmission(
      submission({ city: "مراكش" }),
      agency(),
      deps({ bytes: [await photoBytes(13)] }),
    );
    expect(outcome.decision).toBe("hold");
    expect(outcome.deciding.map((check) => check.code)).toContain("city_mismatch");
  });

  it("holds a submission whose agency has no contact details", async () => {
    const outcome = await verifyListingSubmission(
      submission(),
      agency({ agencyPhone: null, whatsappPhone: null, agencyAddress: null }),
      deps({ bytes: [await photoBytes(14)] }),
    );
    expect(outcome.decision).toBe("hold");
    expect(outcome.deciding.map((check) => check.code)).toContain("contact_missing");
  });

  it("holds a photo too small to show the car", async () => {
    const tiny = await sharp({
      create: { width: 320, height: 240, channels: 3, background: { r: 120, g: 120, b: 120 } },
    })
      .jpeg()
      .toBuffer();
    const outcome = await verifyListingSubmission(submission(), agency(), deps({ bytes: [tiny] }));
    expect(outcome.decision).toBe("hold");
    expect(outcome.deciding.map((check) => check.code)).toContain("photo_too_small");
  });
});

describe("the audit record carries the finding, never the document", () => {
  it("drops anything that is not a check field", async () => {
    const outcome = await verifyListingSubmission(submission(), agency(), deps({ bytes: [await photoBytes(15)] }));
    const leaked = {
      ...outcome,
      checks: [
        {
          ...outcome.checks[0],
          extractedText: "REGISTRE DE COMMERCE — ATLAS LOCATION SARL — RC 12345",
          documentBase64: "JVBERi0xLjQK",
        },
      ],
    };
    const record = redactForAudit(leaked as typeof outcome);
    const serialized = JSON.stringify(record);
    expect(serialized).not.toContain("REGISTRE DE COMMERCE");
    expect(serialized).not.toContain("JVBERi0xLjQK");
    expect(Object.keys(record.checks[0]).sort()).toEqual(["code", "detail", "id", "verdict"]);
  });

  it("keeps the detail short enough to read in a feed", async () => {
    const outcome = await verifyListingSubmission(submission(), agency(), deps({ bytes: [await photoBytes(16)] }));
    const record = redactForAudit({
      ...outcome,
      checks: outcome.checks.map((check) => ({ ...check, detail: "x".repeat(1000) })),
    });
    expect(record.checks.every((check) => check.detail.length <= 240)).toBe(true);
  });
});

describe("the decision maps onto the review queue's own model", () => {
  it("publishes onto a publicly visible status and holds or rejects onto hidden ones", () => {
    expect(PUBLIC_LISTING_STATUSES).toContain(REVIEW_STATUS_BY_DECISION.publish);
    expect(PUBLIC_LISTING_STATUSES).not.toContain(REVIEW_STATUS_BY_DECISION.hold);
    expect(PUBLIC_LISTING_STATUSES).not.toContain(REVIEW_STATUS_BY_DECISION.reject);

    expect(describeListingStatus(REVIEW_STATUS_BY_DECISION.publish).publiclyVisible).toBe(true);
    expect(describeListingStatus(REVIEW_STATUS_BY_DECISION.hold).publiclyVisible).toBe(false);
    expect(describeListingStatus(REVIEW_STATUS_BY_DECISION.reject).publiclyVisible).toBe(false);

    // And the queue calls a held listing "pending review", not "available".
    expect(describeListingStatus(REVIEW_STATUS_BY_DECISION.hold).review).toBe("pending");
    expect(describeListingStatus(REVIEW_STATUS_BY_DECISION.reject).review).toBe("rejected");
    expect(describeListingStatus(REVIEW_STATUS_BY_DECISION.publish).review).toBe("approved");
  });
});

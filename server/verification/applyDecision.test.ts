/**
 * The two ways this feature could quietly go wrong, tested directly:
 * the kill switch that must always win, and the audit record that must never
 * carry the document it was checking.
 */
import { describe, expect, it, vi } from "vitest";
import { decideFromChecks, type VerificationCheck } from "../../shared/listingVerification";
import { applyVerificationOutcome, autoPublishDisabledByEnv, autoPublishEnabled } from "./applyDecision";

type Write = { kind: "update" | "insert"; values: Record<string, unknown> };

function fakeDb(settings: { enabled: boolean } | null, options: { failSettings?: boolean } = {}) {
  const writes: Write[] = [];
  const db = {
    select: () => ({
      from: () => ({
        limit: () => {
          if (options.failSettings) return Promise.reject(new Error("settings unavailable"));
          return Promise.resolve(settings ? [{ id: 1, enabled: settings.enabled }] : []);
        },
      }),
    }),
    update: () => ({
      set: (values: Record<string, unknown>) => ({
        where: () => {
          writes.push({ kind: "update", values });
          return Promise.resolve();
        },
      }),
    }),
    insert: () => ({
      values: (values: Record<string, unknown>) => {
        writes.push({ kind: "insert", values });
        return Promise.resolve();
      },
    }),
  };
  return { db: db as unknown as Parameters<typeof applyVerificationOutcome>[0]["db"], writes };
}

const PASSING: VerificationCheck[] = [
  { id: "rc_document_approved", verdict: "pass", code: "rc_verified", detail: "RC approved" },
  { id: "photos_authentic", verdict: "pass", code: "photo_stock", detail: "photo 1: a real photo", confidence: 0.93 },
];

const PUBLISH = decideFromChecks(PASSING);

describe("the kill switch", () => {
  it("is read from the environment in every spelling an operator might use", () => {
    expect(autoPublishDisabledByEnv({ AUTO_PUBLISH_LISTINGS: "off" } as NodeJS.ProcessEnv)).toBe(true);
    expect(autoPublishDisabledByEnv({ AUTO_PUBLISH_LISTINGS: "FALSE" } as NodeJS.ProcessEnv)).toBe(true);
    expect(autoPublishDisabledByEnv({ AUTO_PUBLISH_LISTINGS: "0" } as NodeJS.ProcessEnv)).toBe(true);
    expect(autoPublishDisabledByEnv({ AUTO_PUBLISH_LISTINGS: "on" } as NodeJS.ProcessEnv)).toBe(false);
    expect(autoPublishDisabledByEnv({} as NodeJS.ProcessEnv)).toBe(false);
  });

  it("follows the settings row, and defaults to on when there is no row", async () => {
    await expect(autoPublishEnabled(fakeDb({ enabled: true }).db)).resolves.toBe(true);
    await expect(autoPublishEnabled(fakeDb({ enabled: false }).db)).resolves.toBe(false);
    await expect(autoPublishEnabled(fakeDb(null).db)).resolves.toBe(true);
  });

  it("treats an unreadable setting as off, not as permission", async () => {
    await expect(autoPublishEnabled(fakeDb(null, { failSettings: true }).db)).resolves.toBe(false);
  });

  it("turns a publish into a hold when the switch is off", async () => {
    vi.stubEnv("AUTO_PUBLISH_LISTINGS", "off");
    try {
      const { db, writes } = fakeDb({ enabled: true });
      const applied = await applyVerificationOutcome({
        db,
        listing: { id: 501, ownerId: 2, title: "Dacia Duster 2023" },
        outcome: PUBLISH,
      });
      expect(applied.outcome.decision).toBe("hold");
      expect(applied.status).toBe("Pending");
      expect(applied.outcome.automation).toBe("kill_switch_off");
      const update = writes.find((write) => write.kind === "update");
      expect(update?.values.status).toBe("Pending");
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("lets a clean submission publish when the switch is on", async () => {
    const { db, writes } = fakeDb({ enabled: true });
    const applied = await applyVerificationOutcome({
      db,
      listing: { id: 501, ownerId: 2, title: "Dacia Duster 2023" },
      outcome: PUBLISH,
    });
    expect(applied.status).toBe("Published");
    const update = writes.find((write) => write.kind === "update");
    expect(update?.values.status).toBe("Published");
    expect(String(update?.values.reviewNotes)).toContain("نُشر آلياً");
  });
});

describe("the audit record", () => {
  it("is written on a publish, with the checks and no document", async () => {
    const { db, writes } = fakeDb({ enabled: true });
    await applyVerificationOutcome({
      db,
      listing: { id: 501, ownerId: 2, title: "Dacia Duster 2023" },
      outcome: PUBLISH,
    });
    const audit = writes.find((write) => write.kind === "insert");
    expect(audit?.values.action).toBe("listing.auto_verified");
    expect(audit?.values.actorId).toBe(0);
    const payload = String(audit?.values.afterData);
    expect(payload).toContain("rc_verified");
    expect(payload).toContain("photo_stock");
    expect(payload).not.toContain("REGISTRE DE COMMERCE");
    expect(payload).not.toContain("base64");
  });
});

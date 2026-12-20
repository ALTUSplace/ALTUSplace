import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { translations } from "../shared/translations";
import { LEGAL_DOCS } from "../shared/legalDocs";
import { canCancelBooking } from "../shared/bookingCancellation";

/**
 * The cancellation copy says what the code does, and nothing more.
 *
 * Measured on 19 December: the Terms promised "free cancellation up to 48 hours
 * before pickup" as the platform fallback, the home FAQ said the same, the badge
 * on every listing said the same, and the listing page offered three tiers — 48
 * hours, 7 days, and "not cancellable once confirmed". None of it was true.
 * `canCancelBooking` looks at the booking's status and its start and nothing
 * else: a renter may cancel until the rental starts, an agency until the start
 * day ends, and the listing's own `cancellationPolicy` is never read. The strict
 * tier was the plainest falsehood: a confirmed booking on a strict listing
 * cancelled fine.
 *
 * So the copy now states the one rule the code runs, in three languages, and
 * these assertions keep both halves honest: the code still behaves that way, and
 * no shipped string promises a window the code does not enforce.
 */
const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

const START = new Date("2027-03-10T09:00:00Z");
const booking = (status: string, startDate: Date) => ({ status, startDate });

describe("the rule the code actually enforces", () => {
  it("lets a renter cancel until the rental starts, and no later", () => {
    expect(canCancelBooking(booking("Confirmed", START), "renter", new Date("2027-03-09T12:00:00Z")).allowed).toBe(true);
    expect(canCancelBooking(booking("Confirmed", START), "renter", START).allowed).toBe(false);
    expect(canCancelBooking(booking("Confirmed", START), "renter", new Date("2027-03-11T09:00:00Z")).allowed).toBe(false);
  });

  it("lets an agency cancel through the start day, because a no-show has to be freed", () => {
    expect(canCancelBooking(booking("Confirmed", START), "partner", new Date("2027-03-10T18:00:00Z")).allowed).toBe(true);
    // Changed 2026-12-19: once the rental has begun the agency closes it as a
    // no-show (Kamal: «إلا مجاش الزبون الوكالة تلغي الحجز»), so the door no longer
    // shuts at the start. The renter's door still does.
    expect(canCancelBooking(booking("Confirmed", START), "partner", new Date("2027-03-11T08:00:00Z")).allowed).toBe(true);
    expect(canCancelBooking(booking("Confirmed", START), "renter", new Date("2027-03-11T08:00:00Z")).allowed).toBe(false);
  });

  it("cancels a strict listing exactly like a flexible one", () => {
    // The listing's cancellationPolicy is not an input to this decision at all,
    // which is why the three tiers were decoration.
    const strictLike = { status: "Confirmed", startDate: START, cancellationPolicy: "strict" };
    expect(canCancelBooking(strictLike, "renter", new Date("2027-03-01T00:00:00Z")).allowed).toBe(true);
  });
});

describe("no shipped string promises a cancellation window the code does not enforce", () => {
  const WINDOW = /\b48\b|7\s*(?:jours?|days?|أيام)|(?:jours?|days?|أيام)\s*7/i;

  it.each(["ar", "fr", "en"] as const)("the home FAQ answer, %s", (language) => {
    const answer = translations[language].faqAnswer4;
    expect(answer, `${language} still promises a window`).not.toMatch(WINDOW);
    expect(answer, `${language} does not say the rental start is the boundary`).toMatch(
      /بداية الكراء|début de la location|rental starts/i,
    );
  });

  it("the badge on every listing", () => {
    const widget = read("client/src/components/ui/BookingWidget.tsx");
    const badges = widget.match(/secure: "[^"]*"/g) ?? [];
    expect(badges.length, "the badge strings moved; update this guard").toBe(3);
    for (const badge of badges) {
      expect(badge, badge).not.toMatch(WINDOW);
      expect(badge, badge).toMatch(/بداية الكراء|début de la location|rental starts/i);
    }
  });

  it("the listing's terms block, all three tiers", () => {
    const page = read("client/src/pages/CarDetails.tsx");
    const tiers = page.match(/termsCancellation(?:Flexible|Moderate|Strict): '[^']*'/g) ?? [];
    expect(tiers.length, "the tier strings moved; update this guard").toBe(9);
    for (const tier of tiers) expect(tier, tier).not.toMatch(WINDOW);
  });

  it.each(["ar", "fr", "en"] as const)("the Terms' cancellation paragraph, %s", (language) => {
    const terms = LEGAL_DOCS["conditions-utilisation"][language];
    const start = terms.indexOf("## 5");
    const paragraph = terms.slice(start, terms.indexOf("تطبق هذه القواعد", start) > -1
      ? terms.indexOf("تطبق هذه القواعد", start)
      : terms.indexOf("\n\n", terms.indexOf("\n\n", start) + 2));
    expect(paragraph.length, `${language} paragraph not found`).toBeGreaterThan(20);
    expect(paragraph, `${language} still promises a window`).not.toMatch(WINDOW);
    expect(paragraph, `${language} does not state the rule`).toMatch(
      /حتى تبدأ مدة الكراء|jusqu'au début de la location|until the rental starts/i,
    );
  });
});

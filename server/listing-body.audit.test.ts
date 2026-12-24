import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderListingBody } from "./_core/prerender";

/**
 * A listing page gave a crawler a complete head and an empty body.
 *
 * Measured 2026-12-19: `/car/30` returned the listing's own title, description,
 * canonical, og:image and a Vehicle JSON-LD carrying the 250 MAD/day offer — and
 * `<div id="root"></div>`. Every listing an agency publishes was invisible for
 * the same reason.
 *
 * The branch already existed and stopped at the head; this is the body, built
 * from the row the head already reads. The live proof is a listing published
 * after the deploy, fetched with a Googlebot agent; this test holds the shape.
 */
const visible = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

const CAR = {
  id: 30,
  title: "Dacia Logan 2019",
  description: "سيارة اقتصادية للكراء في الدار البيضاء.",
  city: "الدار البيضاء",
  cityFr: "Casablanca",
  priceLabel: "250 درهم / يوم",
  isCar: true,
  seats: 5,
  rooms: null,
  area: null,
  year: 2019,
  fuelType: "ديزل",
  transmission: "يدوي",
  agency: "وكالة الأنفا",
  url: "https://altusplace.vercel.app/car/30",
  isDemo: false,
};

describe("a listing page renders its own facts", () => {
  it("carries the title, the price, the city and the agency", () => {
    const html = renderListingBody(CAR);
    expect(html).toContain("<h1>Dacia Logan 2019</h1>");
    expect(visible(html)).toContain("250 درهم / يوم");
    expect(visible(html)).toContain("الدار البيضاء");
    expect(visible(html)).toContain("وكالة الأنفا");
    expect(visible(html)).toContain("2019");
    expect(visible(html).length).toBeGreaterThan(60);
  });

  it("renders a property without the car-only fields", () => {
    const html = renderListingBody({
      ...CAR,
      id: 12,
      title: "شقة مؤثثة في مراكش",
      isCar: false,
      seats: null,
      rooms: 2,
      area: 70,
      year: null,
      fuelType: null,
      transmission: null,
      priceLabel: "4 500 درهم / شهر",
      url: "https://altusplace.vercel.app/property/12",
    });
    const text = visible(html);
    expect(text).toContain("4 500 درهم / شهر");
    expect(text).toContain("2");
    expect(text).toContain("70");
    expect(text).not.toContain("مقاعد");
  });

  it("escapes what the agency typed", () => {
    const html = renderListingBody({ ...CAR, title: '<script>alert("x")</script>' });
    expect(html).not.toContain("<script>alert");
    expect(html).toContain("&lt;script&gt;");
  });

  it("says it is a demo listing when the row is sample data", () => {
    // Measured 2026-12-24 with JS off: `/car/9`, `/car/16` and `/property/13`
    // served a full page with no word about the catalogue being seeded data.
    // The badge is a client component, so the body has to carry the label.
    const html = renderListingBody({ ...CAR, isDemo: true });
    const text = visible(html);
    expect(text).toContain("عرض تجريبي");
    expect(text).toContain("بيانات نموذجية");
    // Before the description, so it is the first thing read after the title.
    expect(html.indexOf("عرض تجريبي")).toBeLessThan(html.indexOf(CAR.description));
  });

  it("says nothing about a demo on a real agency's listing", () => {
    const text = visible(renderListingBody(CAR));
    expect(text).not.toContain("عرض تجريبي");
    expect(text).not.toContain("بيانات نموذجية");
  });

  it("is wired into the listing branch, not beside it", () => {
    const source = readFileSync(join(process.cwd(), "server", "_core", "prerender.ts"), "utf8");
    // One branch, one return: the body is part of the metadata the head already
    // returns, so the two can never be served for different listings.
    expect(source).toContain("bodyHtml: renderListingBody({");
    expect((source.match(/async function listingMetadata/g) ?? []).length).toBe(1);
  });
});

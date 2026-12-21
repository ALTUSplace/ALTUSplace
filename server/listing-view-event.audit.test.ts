/**
 * A listing view has to reach the platform's own table, not only GA4.
 *
 * `listing_analytics_events` had exactly one row in five days because the only
 * writer was the WhatsApp handoff on the car page: `trackEvent` from
 * `@/lib/analytics` is GA4 and never inserts a row, nothing called the
 * procedure with eventType "view", and the WhatsApp button only renders when
 * the listing has an agency number - which no listing in the catalogue has.
 * The partner dashboard reads that table for «المشاهدات» and «نقرات الاتصال»,
 * so a real agency would have seen two permanent zeros and concluded the
 * platform was broken.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { isTrackableListingId, LISTING_VIEW_EVENT } from "../client/src/lib/listingViewEvent";

const read = (path: string) => readFileSync(resolve(import.meta.dirname, "..", path), "utf8");

describe("the listing detail pages report a view to the platform", () => {
  it("sends the event type the procedure already understands", () => {
    expect(LISTING_VIEW_EVENT).toBe("view");
  });

  it("car detail reports one view per page load", () => {
    const source = read("client/src/pages/CarDetails.tsx");
    expect(source, "CarDetails no longer imports the view hook").toContain("useListingViewEvent");
    expect(source, "CarDetails no longer reports a view").toMatch(/useListingViewEvent\(\s*numericListingId/);
    expect(source, "CarDetails does not send the view through listings.trackEvent").toContain(
      "trpc.listings.trackEvent.useMutation",
    );
  });

  it("property detail reports one view per page load", () => {
    const source = read("client/src/pages/PropertyDetailWithVideo.tsx");
    expect(source, "PropertyDetail no longer imports the view hook").toContain("useListingViewEvent");
    expect(source, "PropertyDetail no longer reports a view").toMatch(/useListingViewEvent\(/);
    expect(source, "PropertyDetail does not send the view through listings.trackEvent").toContain(
      "trpc.listings.trackEvent.useMutation",
    );
  });

  it("the property WhatsApp contact fires the click the car page fires", () => {
    const source = read("client/src/pages/PropertyDetailWithVideo.tsx");
    // The same customer action on two pages must land in one bucket, or the
    // dashboard's «نقرات التواصل» counts one page's contact and not the other's.
    expect(source, "the property contact CTA fires nothing").toContain('eventType: "whatsapp_click"');
  });

  it("accepts only a real listing id", () => {
    expect(isTrackableListingId(22)).toBe(true);
    expect(isTrackableListingId(1)).toBe(true);
    expect(isTrackableListingId(0)).toBe(false);
    expect(isTrackableListingId(-3)).toBe(false);
    expect(isTrackableListingId(1.5)).toBe(false);
    expect(isTrackableListingId(Number.NaN)).toBe(false);
    expect(isTrackableListingId(null)).toBe(false);
    expect(isTrackableListingId(undefined)).toBe(false);
  });
});

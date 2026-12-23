/**
 * A listing that does not exist is its own page, not a loading failure.
 *
 * /car/9999 for a browser used to render "تعذر تحميل الإعلانات / الإعلان المطلوب
 * غير متاح حالياً" with a back button and no heading - blaming a load failure for
 * a listing that simply is not there. Crawlers already got a real 404 from the
 * prerender; only the client branch was wrong, and it was wrong on the property
 * page too.
 *
 * The first fix sent a missing row to the site's generic 404. That was wrong in
 * the other direction: someone following an old link to a listing that has been
 * taken down was told the page does not exist, as if they had mistyped it. The
 * missing row now gets `ListingUnavailable` - the listing is gone, here are
 * others - in all three languages, and the generic 404 stays for unknown URLs.
 *
 * The query resolves to null for an id that does not exist or is not public, and
 * rejects only when the load itself failed. Those are two states, so they get two
 * screens: the retry state for a failure, the unavailable-listing page for a
 * missing row.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(resolve(__dirname, "..", path), "utf8");

describe("a missing listing gets its own page, not a loading failure", () => {
  it("the car page keeps a retry state for a failed load and the unavailable page for a missing row", () => {
    const source = read("client/src/pages/CarDetails.tsx");
    expect(source).toContain("import ListingUnavailable from");
    // The failure branch still exists, and it is the one with the retry.
    expect(source).toMatch(/if \(listingQuery\.isError\)[\s\S]{0,400}?refetch/);
    // The missing-row branch says the listing is gone, not that the URL is wrong.
    expect(source).toMatch(/if \(!car\) \{\s*\n\s*return <ListingUnavailable type="car" \/>;/);
  });

  it("the property page does the same", () => {
    const source = read("client/src/pages/PropertyDetailWithVideo.tsx");
    expect(source).toContain("import ListingUnavailable from");
    expect(source).toMatch(/if \(!listing\) \{\s*\n\s*return <ListingUnavailable type="property" \/>;/);
  });

  it("the generic 404 page still exists for unknown URLs, with its own title", () => {
    const source = read("client/src/pages/NotFound.tsx");
    expect(source).toContain("useSEO");
    expect(source).toContain("الصفحة غير موجودة");
  });
});

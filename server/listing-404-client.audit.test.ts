/**
 * A listing that does not exist is a 404, not a loading failure.
 *
 * /car/9999 for a browser used to render "تعذر تحميل الإعلانات / الإعلان المطلوب
 * غير متاح حالياً" with a back button and no heading - blaming a load failure for
 * a listing that simply is not there. Crawlers already got a real 404 from the
 * prerender; only the client branch was wrong, and it was wrong on the property
 * page too.
 *
 * The query resolves to null for an id that does not exist or is not public, and
 * rejects only when the load itself failed. Those are two states, so they get two
 * screens: the retry state for a failure, the site's own 404 for a missing row.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(resolve(__dirname, "..", path), "utf8");

describe("a missing listing renders the site's 404", () => {
  it("the car page keeps a retry state for a failed load and 404s a missing row", () => {
    const source = read("client/src/pages/CarDetails.tsx");
    expect(source).toContain('import NotFound from');
    // The failure branch still exists, and it is the one with the retry.
    expect(source).toMatch(/if \(listingQuery\.isError\)[\s\S]{0,400}?refetch/);
    // The missing-row branch is the 404, not the error copy.
    expect(source).toMatch(/if \(!car\) \{\s*\n\s*return <NotFound \/>;/);
  });

  it("the property page 404s a missing row too", () => {
    const source = read("client/src/pages/PropertyDetailWithVideo.tsx");
    expect(source).toContain('import NotFound from');
    expect(source).toMatch(/if \(!listing\) \{\s*\n\s*return <NotFound \/>;/);
  });

  it("the 404 page is the site's own, with its own title", () => {
    const source = read("client/src/pages/NotFound.tsx");
    expect(source).toContain("useSEO");
    expect(source).toContain("الصفحة غير موجودة");
  });
});

import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { buildListingsSitemap, SitemapBuildError } from "./_core/sitemap";

/**
 * A broken sitemap query and a policy that filtered everything both used to end
 * as an empty urlset with nothing said. Two consequences: an operator could not
 * tell "no pages" from "I broke", and the route answered 200 with an empty
 * sitemap — which tells a crawler the site has no pages at all.
 */
const read = (relative: string) => readFileSync(join(process.cwd(), relative), "utf8");

describe("sitemap failure is loud", () => {
  it("throws a typed error when the query fails instead of returning empty", async () => {
    await expect(buildListingsSitemap(async () => { throw new Error("db down"); })).rejects.toBeInstanceOf(SitemapBuildError);
  });

  it("still returns a valid empty urlset when the policy filters everything", async () => {
    const xml = await buildListingsSitemap(async () => []);
    expect(xml).toContain("<urlset");
    expect(xml).not.toContain("<loc>");
  });

  it("answers the route with 503, not an empty 200, when the build fails", () => {
    const source = read("server/_core/sitemap.ts");
    expect(source).toContain('res.status(503).type("text/plain").send("sitemap temporarily unavailable")');
    expect(source).not.toContain('} catch {\n      sendXml(res, buildUrlset([]));\n    }');
  });

  it("logs the failure with the error", () => {
    const source = read("server/_core/sitemap.ts");
    expect(source).toContain('[sitemap] listings query failed');
    expect(source).toContain('[sitemap] listings route failed');
  });
});

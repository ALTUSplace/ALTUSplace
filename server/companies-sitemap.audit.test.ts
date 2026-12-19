/**
 * The companies sub-sitemap was a permanently empty document.
 *
 * `buildCompaniesSitemap()` returned `buildUrlset([])` with a comment saying
 * public agency pages ship in Phase 2. The public page `/agency/:id` shipped;
 * the sitemap did not, and because the index skips a child with no URLs, nothing
 * looked broken. Live, `/api/sitemap-companies.xml` answered empty while three
 * agencies had published listings.
 *
 * These assertions pin the two halves that have to agree: the URL the agency
 * page actually answers on, and the rule that demo inventory never reaches a
 * sitemap.
 */
import { describe, expect, it } from "vitest";
import { buildCompaniesSitemap, SEO_SITE_URL } from "./_core/sitemap";
import { DEMO_OWNER_OPENIDS } from "./listingOwnerFlags";

describe("the companies sitemap lists real agencies", () => {
  it("emits the public agency URL for an agency with public inventory", async () => {
    const xml = await buildCompaniesSitemap(async () => [{ id: 7, openId: "real-agency-openid" }]);
    expect(xml).toContain(`<loc>${SEO_SITE_URL}/agency/7</loc>`);
    expect(xml.match(/<loc>/g)?.length).toBe(1);
  });

  it("keeps the demo agency out, the same way the listings sitemap does", async () => {
    const xml = await buildCompaniesSitemap(async () => [
      { id: 7, openId: "real-agency-openid" },
      { id: 1, openId: DEMO_OWNER_OPENIDS[0] },
    ]);
    expect(xml).toContain("/agency/7");
    expect(xml).not.toContain("/agency/1<");
    expect(xml.match(/<loc>/g)?.length).toBe(1);
  });

  it("is a valid, empty urlset when no agency has public inventory", async () => {
    const xml = await buildCompaniesSitemap(async () => []);
    expect(xml).toContain("<urlset");
    expect(xml.match(/<loc>/g)).toBeNull();
  });

  it("points at the path the public agency page answers on", async () => {
    // AgencyProfile is routed at `/agency/:id` in App.tsx. A sitemap that listed
    // a prettier slug would advertise a 404, which is worse than listing nothing.
    const xml = await buildCompaniesSitemap(async () => [{ id: 42, openId: "real-agency-openid" }]);
    expect(xml).toContain(`<loc>${SEO_SITE_URL}/agency/42</loc>`);
  });
});

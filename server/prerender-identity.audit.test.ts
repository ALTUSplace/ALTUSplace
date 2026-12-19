import { describe, expect, it } from "vitest";
import { resolveRouteMetadata } from "./_core/prerender";
import { SPA_STATIC_ROUTES } from "../shared/routes/spaPaths";

/**
 * Guard: no declared page may wear the home page's identity.
 *
 * Three times now a route has shipped to crawlers with the home title and
 * description - /blog/preparer-agence-location-altusplace, then /become-agency
 * and /search on 19 December. The cause is one fallthrough: a path the
 * prerender does not describe returns the home metadata, so the crawler gets a
 * duplicate document while a browser gets the real page. Nothing in the type
 * checker, the build or the route's own tests notices.
 *
 * The check is exact and cheap: resolve every declared static route and assert
 * its title and description are not the home page's.
 */
const ORIGIN = "https://altusplace.vercel.app";

describe("prerender identity", () => {
  it("gives no declared page the home page's title or description", async () => {
    const home = await resolveRouteMetadata("/", ORIGIN);

    const offenders: string[] = [];
    for (const path of SPA_STATIC_ROUTES) {
      if (path === "/") continue;
      const metadata = await resolveRouteMetadata(path, ORIGIN);
      if (metadata.title === home.title || metadata.description === home.description) {
        offenders.push(`${path} -> "${metadata.title}"`);
      }
    }

    expect(offenders).toEqual([]);
  }, 60_000);

  it("keeps the home page's own identity intact", async () => {
    const home = await resolveRouteMetadata("/", ORIGIN);
    expect(home.title).toContain("ALTUSplace");
    expect(home.bodyHtml?.length ?? 0).toBeGreaterThan(0);
  }, 60_000);
});

/**
 * The public pages that must answer a crawler with words, not just a head.
 *
 * Every one of these shipped at some point with a correct title and an empty
 * root: the copy lived only in the page component, so a crawler got a title and
 * nothing to index. This is the list that was fixed, and it fails if any of them
 * goes back to an empty body.
 *
 * It is deliberately a list and not "every declared route": 31 of the 54
 * declared routes are app surfaces (login, dashboards, checkout) that are
 * noindex by intent and correctly have no prerendered body. /refunds-cancellations
 * is the one public page still missing a body and it is not in this list yet -
 * add it here when it gets one.
 */
const PAGES_WITH_A_BODY = [
  "/",
  "/about",
  "/become-agency",
  "/become-partner",
  "/contact",
  "/dispute-resolution",
  "/faq",
  "/locations",
  "/properties/for-rent",
  "/search",
  "/refunds-cancellations",
] as const;

describe("prerender body", () => {
  it("gives every public page words, not only a head", async () => {
    const empty: string[] = [];
    for (const path of PAGES_WITH_A_BODY) {
      const metadata = await resolveRouteMetadata(path, ORIGIN);
      if ((metadata.bodyHtml ?? "").length === 0) empty.push(path);
    }
    expect(empty).toEqual([]);
  }, 60_000);

  it("never serves the home body under another page's canonical", async () => {
    const home = await resolveRouteMetadata("/", ORIGIN);
    const same: string[] = [];
    for (const path of PAGES_WITH_A_BODY) {
      if (path === "/") continue;
      const metadata = await resolveRouteMetadata(path, ORIGIN);
      if (metadata.bodyHtml && metadata.bodyHtml === home.bodyHtml) same.push(path);
    }
    expect(same).toEqual([]);
  }, 60_000);
});

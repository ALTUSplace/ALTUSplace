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

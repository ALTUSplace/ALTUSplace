import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ORGANIZATION_ALTERNATE_NAMES,
  ORGANIZATION_CONTACT_EMAIL,
  ORGANIZATION_SOCIAL_PROFILES,
} from "../shared/organization";
import { renderSocialLinks } from "./_core/prerender";

/**
 * The site links to none of its own social profiles, and the Organization node
 * carried no sameAs, no alternate names and no contact address. A search engine
 * had nothing tying the brand to the accounts posting under it, and the Arabic
 * spellings of the name were unknown to it.
 *
 * These hold the three things that fix it: the five profiles are in the
 * prerendered HTML (not only in the React footer, which a crawler reads after
 * hydration), the Organization node states them plus the alternate names, and no
 * page claims noindex unless it is a real 404.
 */
const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

describe("the organisation is linked to its own profiles", () => {
  it("renders all five profiles as real anchors with rel=me", () => {
    const html = renderSocialLinks();
    expect(ORGANIZATION_SOCIAL_PROFILES).toHaveLength(5);
    for (const profile of ORGANIZATION_SOCIAL_PROFILES) {
      expect(html, `${profile.network} missing from the prerendered block`).toContain(`href="${profile.url}"`);
    }
    expect(html.match(/rel="me noopener"/g)).toHaveLength(5);
  });

  it("states sameAs, alternate names and the contact address in the Organization node", () => {
    const shell = read("client/index.html");
    for (const profile of ORGANIZATION_SOCIAL_PROFILES) {
      expect(shell, `${profile.network} missing from the Organization node`).toContain(profile.url);
    }
    for (const name of ORGANIZATION_ALTERNATE_NAMES) {
      expect(shell, `alternate name ${name} missing`).toContain(name);
    }
    expect(shell).toContain(ORGANIZATION_CONTACT_EMAIL);
    expect(shell).toMatch(/"@type": "Organization"/);
  });

  it("emits them from the build-time prerenderer, which is what ships the static HTML", () => {
    const prerender = read("scripts/prerender.mjs");
    // The build-time prerenderer is a separate implementation from the runtime
    // one in server/_core/prerender.ts: it writes dist/public/<route>/index.html,
    // which is the file a crawler actually receives.
    expect(prerender).toContain("ORGANIZATION_SOCIAL_PROFILES");
    expect(prerender).toContain("renderSocialLinksHtml()");
    expect(prerender).toContain("withOrganizationNode(route.jsonLd)");
    expect(prerender).toContain("alternateName: [...ORGANIZATION_ALTERNATE_NAMES]");
  });

  it("puts the profiles in the footer a person reads too", () => {
    const footer = read("client/src/components/Footer.tsx");
    expect(footer).toContain("ORGANIZATION_SOCIAL_PROFILES");
    expect(footer).toContain('rel="me noopener"');
  });

  it("indexes the pages that must be indexed, and noindexes the 404", async () => {
    const { resolveRouteMetadata } = await import("./_core/prerender");
    const missing = await resolveRouteMetadata("/this-page-does-not-exist");
    expect(missing.notFound).toBe(true);
    expect(missing.robots).toMatch(/noindex/);

    // The pages a visitor is meant to find, and that a search engine must index.
    // Deliberately not asserted here: /search, /checkout, /favorites, the admin
    // pages and the demo /car/<id> rows, which are noindex on purpose.
    for (const url of ["/", "/blog/permis-etranger-location-voiture-maroc", "/long-term-rental", "/about"]) {
      const page = await resolveRouteMetadata(url);
      expect(page.notFound, `${url} is a real page`).toBeFalsy();
      expect(page.robots ?? "", `${url} must not claim noindex`).not.toMatch(/noindex/);
    }
  });
});

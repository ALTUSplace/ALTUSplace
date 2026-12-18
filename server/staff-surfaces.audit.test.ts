import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { buildRobotsTxt, buildSitemapIndexXml } from "../shared/sitemap";
import { buildStaticSitemap, buildCitiesSitemap } from "../shared/sitemap";

/**
 * Staff surfaces must never be advertised to customers.
 *
 * The owner's rule (2026-12-18) is that the owner dashboard is for him alone and
 * a customer must not see it. Obscurity is not the protection — the role check
 * on the server is — but the site's own map must not point at the door either:
 * not in a sitemap, not in robots metadata, not in the prerender table.
 */

const root = resolve(import.meta.dirname, "..");
const read = (p: string) => readFileSync(resolve(root, p), "utf8");

const STAFF_PATHS = ["/admin", "/admin/super", "/admin/moderation", "/owner-login", "/super", "/dashboard", "/host"];
const SITE = "https://altusplace.vercel.app";

describe("staff surfaces are not advertised", () => {
  it("no staff path appears in any sitemap", () => {
    const documents = [
      buildStaticSitemap(SITE),
      buildCitiesSitemap(SITE, ["casablanca", "marrakech"]),
      buildSitemapIndexXml(SITE),
    ];
    for (const doc of documents) {
      for (const path of STAFF_PATHS) {
        expect(doc, `sitemap advertises ${path}`).not.toContain(`<loc>${SITE}${path}</loc>`);
      }
    }
  });

  it("robots.txt disallows the staff surfaces and says why", () => {
    const robots = buildRobotsTxt(SITE);
    for (const path of ["/admin", "/super", "/dashboard", "/owner-login", "/host/"]) {
      expect(robots, `robots.txt does not disallow ${path}`).toContain(`Disallow: ${path}`);
    }
    expect(robots).toMatch(/role check on the server/);
  });

  it("the prerender build carries no staff route", () => {
    const prerender = read("scripts/prerender.mjs");
    for (const path of STAFF_PATHS) {
      expect(prerender, `prerender builds ${path}`).not.toContain(`path: "${path}"`);
    }
  });

  it("a staff path that reaches crawler metadata is noindexed, never indexed", () => {
    // /owner-login IS named in the crawler metadata, deliberately: the shell for
    // that URL has to say noindex so a crawler that stumbles on it drops it. The
    // property worth guarding is that the answer is noindex, not that the string
    // is absent.
    const crawlerMeta = read("server/_core/prerender.ts");
    const authBranch = crawlerMeta.slice(crawlerMeta.indexOf("AUTH_ONLY_METADATA"), crawlerMeta.indexOf("classifySpaPath(path)"));
    expect(authBranch).toContain('robots: "noindex, follow"');
    for (const path of STAFF_PATHS) {
      const declared = crawlerMeta.indexOf(`"${path}": {`);
      if (declared >= 0) {
        const branch = crawlerMeta.slice(declared, declared + 2000);
        expect(branch, `${path} is declared outside the noindex branch`).toContain("noindex");
      }
    }
  });

  it("the phone drawer hides staff links from anyone who cannot open them", () => {
    const navbar = read("client/src/components/Navbar.tsx");
    expect(navbar).toContain('key === "admin"');
    expect(navbar).toContain('user?.role === "SUPER_ADMIN"');
    expect(navbar).toMatch(/key === "dashboard"/);
  });

  it("nothing in the customer-facing app links to the staff surfaces", () => {
    const files = [
      "client/src/components/Footer.tsx",
      "client/src/pages/NotFound.tsx",
      "client/src/pages/Profile.tsx",
    ];
    for (const file of files) {
      const source = read(file);
      for (const path of ["/admin", "/owner-login", "/super"]) {
        expect(source, `${file} links to ${path}`).not.toContain(`"${path}"`);
      }
    }
  });

  it("a signed-in customer cannot reach the owner login form", () => {
    const app = read("client/src/App.tsx");
    expect(app).toContain('user?.role === "owner"');
    expect(app).toMatch(/if \(isAuthenticated\) return <Redirect to="\/" replace \/>;/);
    // The old shape rendered the form for anyone authenticated, which is how a
    // logged-in renter could open the owner login screen by URL.
    expect(app).not.toContain("if (isAuthenticated || hasIntent) return <>{children}</>;");
  });
});

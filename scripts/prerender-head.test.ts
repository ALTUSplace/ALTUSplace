import { describe, expect, it } from "vitest";
// @ts-expect-error - plain .mjs module without types
import {
  PRERENDER_ROUTES,
  buildRouteShell,
  renderHead,
  stripRouteHeadTemplate,
} from "./prerender.mjs";
import {
  ROUTE_LOCALES,
  ROUTE_PAGES,
  ROUTE_PAGE_PATHS,
  routeAlternates,
  routeCopyFor,
  routePathFor,
} from "../shared/routes/routePages";
import { resolveRouteMetadata } from "../server/_core/prerender";

/**
 * The static file and the client must declare the same x-default for the same
 * URL. `applyLocales` had this bug and so did this renderer: x-default was
 * always the page's own canonical, so a /fr/... page declared itself the
 * default while the client pointed at the Arabic URL.
 */
const head = (route: Record<string, unknown>) => renderHead({ title: "t", description: "d", ...route }) as string;
const xDefaults = (html: string) => [...html.matchAll(/hreflang="x-default" href="([^"]+)"/g)].map((m) => m[1]);

describe("prerendered head x-default", () => {
  it("keeps the canonical as x-default for a page with no siblings", () => {
    expect(xDefaults(head({ path: "/about" }))).toEqual(["https://altusplace.vercel.app/about"]);
  });

  it("takes x-default from the route when the page has siblings", () => {
    const html = head({ path: "/fr/route/x", xDefault: "/route/x", alternates: [{ hreflang: "ar", path: "/route/x" }] });
    expect(xDefaults(html)).toEqual(["https://altusplace.vercel.app/route/x"]);
  });

  it("never emits two x-default links, even when an alternate claims to be one", () => {
    const html = head({
      path: "/fr/route/x",
      xDefault: "/route/x",
      alternates: [
        { hreflang: "ar", path: "/route/x" },
        { hreflang: "x-default", path: "/route/x" },
      ],
    });
    expect(xDefaults(html)).toHaveLength(1);
  });

  it("keeps the canonical on the page itself", () => {
    const html = head({ path: "/fr/route/x", xDefault: "/route/x" });
    expect(html).toContain('rel="canonical" href="https://altusplace.vercel.app/fr/route/x"');
  });
});

/**
 * The static shells for the route pages.
 *
 * Two renderers exist on this site: this build script writes the file a browser
 * receives, and `server/_core/prerender.ts` answers the crawler path. The
 * specs below hold them to the same strings for the same URL, because the bug
 * this closes was exactly a divergence between the two.
 */
const SITE = "https://altusplace.vercel.app";
const TEMPLATE = `<!doctype html><html lang="ar" dir="rtl"><head><title>old</title><meta name="description" content="old"></head><body><div id="root"></div></body></html>`;
/** What `main()` does before writing a file: drop the template's own head tags. */
const STRIPPED = stripRouteHeadTemplate(TEMPLATE);

type Shell = {
  path: string;
  file: string;
  title: string;
  description: string;
  lang?: string;
  dir?: string;
  alternates?: { hreflang: string; path: string }[];
  xDefault?: string;
  bodyHtml?: string;
};

const routes = PRERENDER_ROUTES as Shell[];
const routeShells = routes.filter((route) => route.path.includes("/route/"));
const shellFor = (path: string): Shell => {
  const found = routes.find((route) => route.path === path);
  if (!found) throw new Error(`no shell for ${path}`);
  return found;
};
const hreflangs = (html: string) =>
  [...html.matchAll(/hreflang="([^"]+)" href="([^"]+)"/g)].map((match) => ({
    hreflang: match[1],
    href: match[2],
  }));

describe("static route page shells", () => {
  it("writes one shell per route URL in every language", () => {
    expect(routeShells.map((route) => route.path).sort()).toEqual([...ROUTE_PAGE_PATHS].sort());
    for (const route of routeShells) {
      expect(route.file, route.path).toBe(`${route.path.slice(1)}/index.html`);
      expect(route.bodyHtml, `${route.path} has no body`).toBeTruthy();
    }
  });

  it("contains every route path, so a new route cannot ship without a shell", () => {
    const paths = routes.map((route) => route.path);
    for (const path of ROUTE_PAGE_PATHS) expect(paths, path).toContain(path);
  });

  it("gives each shell one title, one description, a self canonical and its alternates", () => {
    for (const page of ROUTE_PAGES) {
      const alternates = routeAlternates(page.slug);
      for (const locale of ROUTE_LOCALES) {
        const copy = routeCopyFor(page, locale);
        if (!copy) continue;
        const path = routePathFor(page.slug, locale);
        const html = buildRouteShell(STRIPPED, shellFor(path));
        expect(html.match(/<title>/g), path).toHaveLength(1);
        expect(html, path).toContain(`<title>${copy.title}</title>`);
        expect(html.match(/<meta name="description"/g), path).toHaveLength(1);
        expect(html, path).toContain(`rel="canonical" href="${SITE}${path}"`);
        // The same four links; order is the renderer's (x-default first).
        const byHreflang = (entries: { hreflang: string; href: string }[]) =>
          [...entries].sort((a, b) => a.hreflang.localeCompare(b.hreflang));
        expect(byHreflang(hreflangs(html)), path).toEqual(
          byHreflang(
            alternates.map((alternate) => ({
              hreflang: alternate.hreflang,
              href: `${SITE}${alternate.path}`,
            })),
          ),
        );
      }
    }
  });

  it("declares the Arabic URL as x-default on all three locales", () => {
    for (const page of ROUTE_PAGES) {
      const arabic = `${SITE}/route/${page.slug}`;
      for (const locale of ROUTE_LOCALES) {
        if (!routeCopyFor(page, locale)) continue;
        const html = buildRouteShell(STRIPPED, shellFor(routePathFor(page.slug, locale)));
        const defaults = hreflangs(html).filter((entry) => entry.hreflang === "x-default");
        expect(defaults, `${page.slug}/${locale}`).toEqual([
          { hreflang: "x-default", href: arabic },
        ]);
      }
    }
  });

  it("declares the language and direction of the URL it is served at", () => {
    const page = ROUTE_PAGES[0];
    const french = buildRouteShell(STRIPPED, shellFor(`/fr/route/${page.slug}`));
    expect(french).toContain('<html lang="fr" dir="ltr">');
    expect(french).toContain('<meta property="og:locale" content="fr_MA">');
    const arabic = buildRouteShell(STRIPPED, shellFor(`/route/${page.slug}`));
    expect(arabic).toContain('<html lang="ar" dir="rtl">');
    expect(arabic).toContain('<meta property="og:locale" content="ar_MA">');
    const english = buildRouteShell(STRIPPED, shellFor(`/en/route/${page.slug}`));
    expect(english).toContain('<html lang="en" dir="ltr">');
    expect(english).toContain('<meta property="og:locale" content="en_MA">');
  });

  it("serves /about its own title, not the homepage title", () => {
    const about = shellFor("/about");
    const home = shellFor("/");
    expect(about.title).not.toBe(home.title);
    const html = buildRouteShell(STRIPPED, about);
    expect(html).toContain(`<title>${about.title}</title>`);
    expect(html).not.toContain(`<title>${home.title}</title>`);
  });

  it("puts the body inside #root, with the page's own words in it", () => {
    const page = ROUTE_PAGES[0];
    const copy = routeCopyFor(page, "ar");
    if (!copy) throw new Error("the first route has no Arabic copy");
    const html = buildRouteShell(STRIPPED, shellFor(`/route/${page.slug}`));
    expect(html).not.toContain('<div id="root"></div>');
    expect(html).toContain(`<div id="root"><article><h1>${copy.h1}</h1>`);
    for (const entry of copy.faq) expect(html, entry.q).toContain(entry.q);
  });

  it("agrees with the runtime renderer on the head and the body of the same URL", async () => {
    // One renderer, one copy: the file a browser gets and the document the
    // crawler path builds must be the same page. This is the guard against the
    // drift that produced the bug in the first place.
    for (const page of ROUTE_PAGES) {
      for (const locale of ROUTE_LOCALES) {
        if (!routeCopyFor(page, locale)) continue;
        const path = routePathFor(page.slug, locale);
        const shell = shellFor(path);
        const api = await resolveRouteMetadata(path, SITE);
        expect(shell.title, path).toBe(api.title);
        expect(shell.description, path).toBe(api.description);
        expect(api.canonical, path).toBe(`${SITE}${path}`);
        expect(shell.bodyHtml, path).toBe(api.bodyHtml);
        expect(
          (api.alternates ?? []).map((alternate) => ({ hreflang: alternate.hreflang, href: alternate.href })),
          path,
        ).toEqual((shell.alternates ?? []).map((alternate) => ({
          hreflang: alternate.hreflang,
          href: `${SITE}${alternate.path}`,
        })));
      }
    }
  });
});

/**
 * The share card is one PNG at 1200x630. A crawler that has to guess the type
 * sniffs it, and WhatsApp - the client that matters most for this audience -
 * refuses WebP and is unreliable with an untyped card. Measured on the live
 * build on 2026-12-20: every prerendered page carried og:image:width and
 * og:image:height but no og:image:type, and the alt text repeated the brand
 * ("ALTUSplace - ... | ALTUSplace") because the title already ends with it.
 */
describe("the share card declares what it is", () => {
  it("names the image type as PNG", () => {
    expect(head({ path: "/about" })).toContain('<meta property="og:image:type" content="image/png">');
  });

  it("does not repeat the brand in the image alt text", () => {
    const html = head({ path: "/about", title: "من نحن | ALTUSplace" });
    expect(html).toContain('<meta property="og:image:alt" content="ALTUSplace — من نحن">');
  });
});

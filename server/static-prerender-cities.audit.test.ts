import { describe, expect, it } from "vitest";
// The file that is actually served for /city/<slug> in production is written by
// this build script, not by the runtime renderer in server/_core/prerender.ts.
// Two renderers exist on this site; a change to one proves nothing about the
// other, so this test reads the one that writes dist/public.
// @ts-expect-error - plain .mjs build script, no types
import { PRERENDER_ROUTES, buildRouteShell } from "../scripts/prerender.mjs";

const TEMPLATE = `<!doctype html><html lang="ar" dir="rtl"><head><title>old</title></head><body><div id="root"></div></body></html>`;

type Route = { path: string; file: string; title: string; description: string; bodyHtml?: string };

describe("static city prerender", () => {
  const routes = PRERENDER_ROUTES as Route[];
  const cityRoutes = routes.filter((route) => route.path.startsWith("/city/"));

  it("writes a shell for every city slug the site links to", () => {
    const paths = cityRoutes.map((route) => route.path);
    for (const slug of ["casablanca", "marrakech", "agadir", "rabat", "tangier", "fes", "deroua", "nouaceur", "berrechid"]) {
      expect(paths, slug).toContain(`/city/${slug}`);
    }
    // The copy file spells it `tanger`, the page is `tangier`.
    expect(paths).toContain("/city/tangier");
  });

  it("leaves no city shell with an empty root", () => {
    // The whole point of the fix: a crawler that fetches /city/<slug> must get
    // that city's words, not `<div id="root"></div>`.
    const empty = cityRoutes.filter((route) => !route.bodyHtml).map((route) => route.path);
    expect(empty).toEqual([]);
  });

  it("puts each city's own words inside #root, not the empty shell", () => {
    for (const route of cityRoutes) {
      if (!route.bodyHtml) continue;
      const html = buildRouteShell(TEMPLATE, route);
      expect(html, route.path).not.toContain('<div id="root"></div>');
      const root = html.slice(html.indexOf('<div id="root">'), html.indexOf("</body>"));
      expect(root.length, route.path).toBeGreaterThan(400);
      expect(root, route.path).toContain("<h1>");
      expect(root, route.path).toContain("<h2>");
    }
  });

  it("gives every city a different title and body", () => {
    const titles = new Set<string>();
    const bodies = new Set<string>();
    for (const route of cityRoutes) {
      if (!route.bodyHtml) continue;
      titles.add(route.title);
      bodies.add(route.bodyHtml);
    }
    const withCopy = cityRoutes.filter((route) => route.bodyHtml).length;
    expect(titles.size).toBe(withCopy);
    expect(bodies.size).toBe(withCopy);
  });
});

import { describe, expect, it } from "vitest";
// @ts-expect-error - plain .mjs module without types
import { renderHead } from "./prerender.mjs";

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

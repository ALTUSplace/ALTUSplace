import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { CSP_HEADER_VALUE, DEV_CSP_HEADER_VALUE } from "../shared/security/csp";

const root = resolve(import.meta.dirname, "..");
const read = (relativePath: string) => readFileSync(resolve(root, relativePath), "utf8");

/**
 * Locale batch (2026-12-16): a French visitor on /fr/route/... met French copy
 * inside an Arabic navbar, a dead /fr breadcrumb, and a dev server that could
 * not run under the production CSP.
 */
describe("locale batch contracts", () => {
  it("the route page adopts its URL's language into the app context, for the visit only", () => {
    const page = read("client/src/pages/RouteLanding.tsx");
    // The page shows the URL's language, but reading one page in French must not
    // rewrite an Arabic visitor's saved choice: one visit to an Arabic route URL
    // used to leave a French visitor's stored preference at `ar`.
    expect(page).toContain("const { language, setLanguageForVisit } = useLanguage();");
    expect(page).toContain("if (language !== locale) setLanguageForVisit(locale);");
    expect(page, "the persisting setter must not be used for the URL locale").not.toMatch(/[^t]setLanguage\(locale\)/);
    // once per mount, so it cannot fight the switcher's sibling navigation
    expect(page).toContain("const languageApplied = useRef(false);");
  });

  it("keeps the switcher navigating to the sibling URL", () => {
    const page = read("client/src/pages/RouteLanding.tsx");
    expect(page).toContain("href={routePathFor(page.slug, entry)}");
    expect(page).toContain("hrefLang={entry}");
  });

  it("never renders a breadcrumb link to a path with no page", () => {
    const nav = read("client/src/components/BreadcrumbNav.tsx");
    expect(nav).toContain('import { classifySpaPath } from "@shared/routes/spaPaths";');
    expect(nav).toContain('const hasPage = !isLocalePrefix && classifySpaPath(currentPath) === "known";');
    expect(nav).toContain("path: hasPage ? currentPath : null,");
    expect(nav).toContain("{isLast || !item.path ? (");
  });

  it("keeps the production CSP strict and gives development its own derived policy", () => {
    const security = read("server/_core/security.ts");
    expect(security).toContain('process.env.NODE_ENV === "development" ? DEV_CSP_HEADER_VALUE : CSP_HEADER_VALUE');
    // production stays as it was
    expect(CSP_HEADER_VALUE).not.toContain("unsafe-eval");
    expect(CSP_HEADER_VALUE).toContain("upgrade-insecure-requests");
    // development is derived, not hand-written, and is actually usable
    expect(DEV_CSP_HEADER_VALUE).toContain("'unsafe-eval'");
    expect(DEV_CSP_HEADER_VALUE).toContain("ws:");
    expect(DEV_CSP_HEADER_VALUE).not.toContain("upgrade-insecure-requests");
  });

  it("has one contract page instead of a second orphan terms page", () => {
    const app = read("client/src/App.tsx");
    expect(app).toContain('<Route path="/terms">');
    expect(app).toContain('to="/conditions-utilisation"');
    expect(() => read("client/src/pages/TermsOfService.tsx")).toThrow();
  });
});

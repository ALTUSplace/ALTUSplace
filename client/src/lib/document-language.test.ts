import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { getDirectionForLanguage, languageFromPath } from "@/contexts/LanguageContext";

/**
 * A French page inside lang="ar-MA" dir="rtl".
 *
 * /fr/route/... and /en/route/... render French and English copy, and the
 * document element kept the Arabic language and right-to-left direction after
 * hydration: a screen reader reads French with an Arabic voice and a crawler is
 * told the page is Arabic, on URLs already in the sitemap.
 *
 * The cause was an effect order, not a missing line: the route page synced the
 * context to its path on mount, then the provider's own effect read the stored
 * preference (Arabic) and set it back.
 */

const root = join(import.meta.dirname, "../../..");
const read = (path: string) => readFileSync(join(root, path), "utf8");

describe("the document language follows the URL", () => {
  it("reads the language a path names", () => {
    expect(languageFromPath("/fr/route/casablanca-marrakech")).toBe("fr");
    expect(languageFromPath("/en/route/casablanca-marrakech")).toBe("en");
    expect(languageFromPath("/fr/casablanca")).toBe("fr");
    expect(languageFromPath("/en")).toBe("en");
    expect(languageFromPath("/route/casablanca-marrakech")).toBeNull();
    expect(languageFromPath("/")).toBeNull();
    expect(languageFromPath(null)).toBeNull();
    // A page whose slug merely starts with those letters is not a locale.
    expect(languageFromPath("/france-guide")).toBeNull();
  });

  it("sets the document element from the language it lands on", () => {
    const context = read("client/src/contexts/LanguageContext.tsx");
    expect(context).toContain("document.documentElement.lang = getLocaleForLanguage(language)");
    expect(context).toContain("document.documentElement.dir = direction");
    expect(getDirectionForLanguage("fr")).toBe("ltr");
    expect(getDirectionForLanguage("en")).toBe("ltr");
    expect(getDirectionForLanguage("ar")).toBe("rtl");
  });

  it("never lets the stored preference override a language in the path", () => {
    const context = read("client/src/contexts/LanguageContext.tsx");
    // The saved-preference effect returns early when the path names a language.
    expect(context).toMatch(/if \(languageFromPath\([^)]*\)\) return;/);
    // And the first render already uses the path, so nothing flickers from ar.
    expect(context).toContain("return fromPath ?? \"ar\";");
  });
});

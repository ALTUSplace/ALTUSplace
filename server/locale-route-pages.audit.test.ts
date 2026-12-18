import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * A route page must speak the language the visitor selected.
 *
 * `/route/:slug` passed no `locale`, and RouteLanding defaults it to "ar", so all
 * five route pages rendered Arabic with an Arabic <html lang> even on the English
 * site — the defect the pre-launch audit reported for /route/*.
 */

const root = resolve(import.meta.dirname, "..");
const read = (p: string) => readFileSync(resolve(root, p), "utf8");

describe("route landing pages follow the UI language", () => {
  it("the bare /route/:slug route takes its locale from the language context", () => {
    const app = read("client/src/App.tsx");
    expect(app).toContain("RouteLandingAutoLocale");
    const bare = app.slice(app.indexOf('<Route path="/route/:slug">'), app.indexOf('<Route path="/fr/route/:slug">'));
    expect(bare).toContain("RouteLandingAutoLocale slug={slug}");
    expect(app).toContain("const { language } = useLanguage();");
    expect(app).toContain("locale={language}");
  });

  it("the prefixed routes stay pinned to their own locale", () => {
    const app = read("client/src/App.tsx");
    expect(app).toContain('<RouteLandingPage slug={slug} locale="fr" />');
    expect(app).toContain('<RouteLandingPage slug={slug} locale="en" />');
  });

  it("the blog index carries its visible copy in all three languages", () => {
    const page = read("client/src/pages/BlogPage.tsx");
    expect(page).toContain("const BLOG_UI");
    for (const lang of ["ar:", "fr:", "en:"]) {
      expect(page, `BLOG_UI is missing ${lang}`).toContain(lang);
    }
    // The page must render from the map, not from hardcoded Arabic in the JSX.
    expect(page).toContain("{ui.h1}");
    expect(page).toContain("{ui.cards[0].title}");
    expect(page).toContain("{ui.cards[2].body}");
    // The old claim that a new article appears every week was not true and is gone.
    expect(page).not.toContain("مقال جديد كل أسبوع");
  });
});

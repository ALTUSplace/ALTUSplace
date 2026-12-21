import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Every blog article page has to name itself in the trail.
 *
 * The breadcrumb lives in the app shell and knows only the URL, so a page that
 * never registers a label falls back to the slug-derived one: the fourth article
 * rendered «Permis Etranger Location Voiture Maroc» on the Arabic and English
 * pages while its h1 was localised. The three older articles call
 * useBreadcrumbLabel(copy.title); this keeps the fourth (and any fifth) honest.
 */
const DIR = "client/src/pages";
const articles = readdirSync(resolve(process.cwd(), DIR)).filter((name) => /^BlogArticle.*\.tsx$/.test(name));

describe("blog article breadcrumbs", () => {
  it("finds the article pages", () => {
    expect(articles.length).toBeGreaterThanOrEqual(4);
  });

  it.each(articles)("%s names itself in the trail", (file) => {
    const source = readFileSync(resolve(process.cwd(), DIR, file), "utf8");
    expect(source, `${file} does not import useBreadcrumbLabel`).toContain("useBreadcrumbLabel");
    expect(source, `${file} never registers its own title`).toMatch(/useBreadcrumbLabel\(copy\.title\)/);
  });
});

import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * A heading inside a dark panel has to declare its own colour.
 *
 * index.css carries an unlayered `h1, h2, h3, h4, h5, h6 { color: var(--ink-primary) }`
 * rule. A declared colour on the element always beats an inherited one, so
 * `text-white` on a surrounding section never reaches a heading inside it. The
 * /properties/for-rent hero learned this the hard way: its h1 rendered
 * rgb(26,26,26) on a rgb(28,28,30) card — about 1:1 — in all three languages,
 * while /locations, which sets the same colour inline, was correct.
 *
 * The rule is about the element, not the page: this checks the pages that put
 * headings inside a dark panel, and it fails if one of them stops declaring.
 */
const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

const DARK_PANEL = /bg-\[#1C1C1E\]|bg-brand-panel/;
const HEADING = /<h[123][\s>]/;

/** The slice from a dark panel's opening tag to the end of its section. */
function darkPanelHeadings(source: string): string[] {
  const slices: string[] = [];
  let from = 0;
  while (true) {
    const match = DARK_PANEL.exec(source.slice(from));
    if (!match) break;
    const start = from + match.index;
    const end = source.indexOf("</section>", start);
    if (end === -1) break;
    const slice = source.slice(start, end);
    if (HEADING.test(slice)) slices.push(slice);
    from = end;
  }
  return slices;
}

const PAGES = [
  "client/src/pages/PropertiesForRent.tsx",
  "client/src/pages/LocationLanding.tsx",
  // The four blog articles carry the same hero: a dark panel with an h1 that sets
  // its own ink, because the unlayered h1 rule beats an inherited colour. The
  // theme sweep turned those panels into light surfaces once and left the cream
  // ink on the heading, so every article title measured 1.05:1 in light mode.
  "client/src/pages/BlogArticleRentalTerms.tsx",
  "client/src/pages/BlogArticleBookingSteps.tsx",
  "client/src/pages/BlogArticleAgencyPrep.tsx",
  "client/src/pages/BlogArticleForeignLicence.tsx",
];

describe("headings inside a dark panel set their own colour", () => {
  it.each(PAGES)("%s", (page) => {
    const panels = darkPanelHeadings(read(page));
    expect(panels.length, `${page} has no dark panel with a heading; update this guard`).toBeGreaterThan(0);
    for (const panel of panels) {
      expect(panel, `${page}: a heading in a dark panel inherits its colour and renders near-black`).toMatch(
        /style=\{\{ color: "var\(--brand-panel-ink\)" \}\}/,
      );
    }
  });
});

/**
 * The `{{legal-pending}}` token must never reach a visitor.
 *
 * `legal/conditions-utilisation.md` marks the place where the owner's legal
 * details will go with that token, and the browser page replaces it with a
 * sentence. The two prerenderers did not, so a crawler (and anyone without JS)
 * read the raw token on /conditions-utilisation, and the maintainer note that
 * sits in an HTML comment above it.
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { legalDocFor } from "../shared/legalDocs";
import { LEGAL_PENDING_NOTICE, LEGAL_PENDING_TOKEN } from "../shared/legalPending";
import { renderLegalBody } from "./_core/prerender";

const SLUGS = ["conditions-utilisation", "politique-confidentialite", "mentions-legales", "faq"];

const textOf = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

describe("the served legal body carries no token", () => {
  for (const slug of SLUGS) {
    it(`/${slug}: no braces, and the pending sentence is there`, () => {
      const source = legalDocFor(slug, "ar");
      expect(source, `${slug} is missing from shared/legalDocs.ts`).toBeTruthy();
      const body = renderLegalBody(source as string);

      // The whole point: nothing inside double braces reaches the reader.
      expect(body).not.toMatch(/[{}]/);
      expect(body).not.toContain(LEGAL_PENDING_TOKEN);

      // Maintainer notes are comments in the markdown, not body text.
      expect(body).not.toMatch(/<!--/);
      expect(body).not.toContain("They are replaced on the page");

      // The sentence the browser page shows is the sentence the crawler reads —
      // on the documents that carry the token.
      if ((source as string).includes(LEGAL_PENDING_TOKEN)) {
        expect(textOf(body)).toContain(textOf(LEGAL_PENDING_NOTICE.ar).slice(0, 60));
      }
    });
  }

  it("the token still exists in the markdown, so the page can place the sentence", () => {
    expect(legalDocFor("conditions-utilisation", "ar")).toContain(LEGAL_PENDING_TOKEN);
  });
});

// The build-time prerenderer is a second implementation of the same rule. When a
// build is present, compare what it wrote with what the server would write.
const DIST = resolve(__dirname, "..", "dist", "public");
const built = (slug: string) => resolve(DIST, slug, "index.html");

describe.skipIf(!existsSync(built("conditions-utilisation")))(
  "the built static file matches the server body",
  () => {
    for (const slug of SLUGS) {
      it(`/${slug}: dist file has no braces and the same text`, () => {
        const html = readFileSync(built(slug), "utf8");
        const root = html.slice(html.indexOf('<div id="root"'));
        const article = root.slice(root.indexOf("<article>"), root.indexOf("</article>") + 10);
        expect(article, `${slug}: no <article> in the built file`).toContain("<article>");
        expect(article).not.toMatch(/[{}]/);
        const expected = textOf(renderLegalBody(legalDocFor(slug, "ar") as string));
        expect(textOf(article)).toBe(expected);
      });
    }
  },
);

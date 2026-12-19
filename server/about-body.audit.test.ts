/**
 * /about answered a crawler with a title and an empty root.
 *
 * Measured live at 16:26: 53 characters for a browser-visible page that a real
 * agency or a journalist might land on, while every other page had a body. The
 * page has its copy in one place; the runtime renderer now writes it.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { ABOUT_COPY, aboutCopy } from "../shared/aboutCopy";
import { renderAboutBody } from "./_core/prerender";

const LANGUAGES = ["ar", "fr", "en"] as const;
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

describe("the about page has its words in all three languages", () => {
  for (const language of LANGUAGES) {
    it(`${language} has a heading, an intro and three cards`, () => {
      const copy = aboutCopy(language);
      expect(copy.heading.trim()).toBeTruthy();
      expect(copy.intro.trim()).toBeTruthy();
      expect(copy.cards).toHaveLength(3);
      expect(copy.cards.every((card) => card.title.trim() && card.body.trim())).toBe(true);
    });
  }
});

describe("the crawler gets the page, not a title", () => {
  it("renders a body with the heading, the intro and every card", () => {
    const body = renderAboutBody();
    expect(body).toContain("<article>");
    const copy = ABOUT_COPY.ar;
    const plain = text(body);
    expect(plain).toContain(copy.heading);
    expect(plain).toContain(copy.intro);
    for (const card of copy.cards) expect(plain).toContain(card.title);
    expect(plain.length).toBeGreaterThan(300);
  });

  it("the route serves it, and the page and the renderer read one module", () => {
    const prerender = readFileSync(resolve(__dirname, "_core", "prerender.ts"), "utf8");
    expect(prerender).toContain('path === "/about" ? { bodyHtml: renderAboutBody() }');
    const page = readFileSync(resolve(__dirname, "..", "client", "src", "pages", "About.tsx"), "utf8");
    // One source: the page imports the same module rather than keeping its own copy.
    expect(page).toContain("@shared/aboutCopy");
    expect(page).not.toMatch(/const COPY: Record<Language/);
  });
});

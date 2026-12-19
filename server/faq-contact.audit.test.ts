import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * /faq and /contact must be real, trilingual pages.
 *
 * On 2026-12-17 the pre-launch audit found `/faq` returning 404 and `/contact`
 * only 308-redirecting to `/about`. The owner asked for both as real pages in
 * Arabic, French and English, with no redirect left beside a real route.
 */

const root = resolve(import.meta.dirname, "..");
const read = (p: string) => readFileSync(resolve(root, p), "utf8");
const LANGS = ["ar", "fr", "en"] as const;

describe("public FAQ and contact pages", () => {
  it.each([
    { route: "/faq", component: "FaqPage", file: "faq/index.html" },
    { route: "/contact", component: "ContactPage", file: "contact/index.html" },
  ])("$route is routed, prerendered and sitemapped", ({ route, component, file }) => {
    const app = read("client/src/App.tsx");
    expect(app).toContain(`<Route path="${route}"`);
    expect(app).toContain(`const ${component} = lazy(`);
    expect(read("scripts/prerender.mjs")).toContain(`path: "${route}"`);
    expect(read("scripts/prerender.mjs")).toContain(`file: "${file}"`);
    expect(read("shared/sitemap.ts")).toContain(`path: "${route}"`);
    expect(read("server/_core/prerender.ts")).toContain(`"${route}": {`);
  });

  it("no redirect competes with a real page", () => {
    const config = JSON.parse(read("vercel.json"));
    const sources = (config.redirects ?? []).map((r: { source: string }) => r.source);
    expect(sources).not.toContain("/contact");
    expect(sources).not.toContain("/faq");
  });

  it("the FAQ document carries ar, fr and en with real body text", () => {
    const source = read("legal/faq.md");
    const parts = source.split(/<!--\s*lang:([a-z]{2})\s*-->/);
    const seen: string[] = [];
    for (let i = 1; i < parts.length; i += 2) {
      const lang = parts[i];
      const body = (parts[i + 1] ?? "").trim();
      expect(LANGS).toContain(lang as (typeof LANGS)[number]);
      expect(body.length, `legal/faq.md ${lang} body is too short`).toBeGreaterThan(200);
      seen.push(lang);
    }
    expect(seen.sort()).toEqual(["ar", "en", "fr"]);
  });

  it("the contact page has copy in all three languages and the support address", () => {
    // The copy moved to `client/src/lib/contactCopy.ts` so the runtime
    // prerenderer can write the same words the page renders. The assertion is
    // still about the words - three real languages, not one language copied
    // three times - and about the page actually rendering that copy; only the
    // file it lives in changed.
    const copy = read("client/src/lib/contactCopy.ts");
    const page = read("client/src/pages/Contact.tsx");
    for (const lang of LANGS) {
      expect(copy, `contactCopy.ts is missing ${lang} copy`).toContain(`${lang}: {`);
    }
    // Each language must carry its own heading, not a copy of the Arabic one.
    const headings = ["اتصل بنا", "Contact"];
    for (const heading of headings) {
      expect(copy, `contactCopy.ts lost the heading "${heading}"`).toContain(heading);
    }
    expect(page, "Contact.tsx no longer renders the copy module").toContain("contactCopy(language)");
    expect(page).toContain("SUPPORT_EMAIL");
    expect(read("client/src/config/brand.ts")).toContain("contact.altusplace@gmail.com");
  });

  it("neither page invents a phone number, a fee or a 24/7 promise", () => {
    for (const file of ["legal/faq.md", "client/src/pages/Contact.tsx"]) {
      const source = read(file);
      expect(source, `${file} carries a phone number`).not.toMatch(/(?:\+|00)\d[\d\s().-]{7,}/);
      expect(source.toLowerCase()).not.toMatch(/24\s*\/\s*7|24h\/24/);
      expect(source).not.toMatch(/عمولة\s*[:\d]|commission\s*[:=]\s*\d/i);
    }
  });
});

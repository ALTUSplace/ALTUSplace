import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { SITE_ROUTE_COPY } from "../shared/siteRouteCopy";
import { searchCopy } from "../client/src/lib/searchCopy";
import { propertiesForRentCopy } from "../client/src/lib/propertiesForRentCopy";

/**
 * One source for the copy a crawler and a browser both read.
 *
 * `/`, `/search` and `/properties/for-rent` each had their title and description
 * written twice: in the client page or its copy module, and again in
 * `scripts/prerender.mjs`, which writes the static shells. The copies drifted
 * every time they were edited, and on 19 December the home page served a crawler
 * a description the browser never showed — and /search served the home page's
 * title, because the second copy had been pasted from it.
 *
 * The strings now live in `shared/siteRouteCopy.ts` and nowhere else. These
 * assertions keep it that way: every consumer must import the module, and no
 * consumer may repeat one of its strings.
 */
const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

const CONSUMERS = [
  "client/src/pages/Home.tsx",
  "client/src/lib/searchCopy.ts",
  "client/src/lib/propertiesForRentCopy.ts",
  "server/_core/prerender.ts",
  "scripts/prerender.mjs",
];

describe("the marketing copy has one source", () => {
  it.each(CONSUMERS)("%s reads the shared module", (path) => {
    expect(read(path), `${path} does not import the shared module`).toContain("SITE_ROUTE_COPY");
  });

  it.each(CONSUMERS)("%s keeps no copy of its own", (path) => {
    const source = read(path);
    for (const key of ["home", "search", "propertiesForRent"] as const) {
      for (const locale of ["ar", "fr", "en"] as const) {
        const { title, description } = SITE_ROUTE_COPY[key][locale];
        // A quoted title is a second copy. The bare words may still appear inside
        // a branded title ("… | ALTUSplace"), which every renderer builds itself.
        expect(source, `${path} repeats ${key}.${locale}.title`).not.toContain(`"${title}"`);
        expect(source, `${path} repeats ${key}.${locale}.title`).not.toContain(`'${title}'`);
        expect(source, `${path} repeats ${key}.${locale}.description`).not.toContain(description);
      }
    }
  });

  it("the build-time prerenderer loads the TypeScript module directly", () => {
    // No generated JSON and no build step: Node strips the types, which is what
    // makes one source possible for a plain .mjs script.
    expect(read("scripts/prerender.mjs")).toContain('from "../shared/siteRouteCopy.ts"');
  });

  it("every route carries three languages, all non-empty", () => {
    for (const key of ["home", "search", "propertiesForRent"] as const) {
      for (const locale of ["ar", "fr", "en"] as const) {
        const copy = SITE_ROUTE_COPY[key][locale];
        expect(copy.title.trim().length, `${key}.${locale}.title`).toBeGreaterThan(0);
        expect(copy.description.trim().length, `${key}.${locale}.description`).toBeGreaterThan(0);
      }
    }
  });

  it("the client copy agrees with the module in all three languages", () => {
    for (const language of ["ar", "fr", "en"] as const) {
      expect(searchCopy(language), `search, ${language}`).toEqual(SITE_ROUTE_COPY.search[language]);
      const properties = propertiesForRentCopy(language);
      expect(properties.title, `properties title, ${language}`).toBe(SITE_ROUTE_COPY.propertiesForRent[language].title);
      expect(properties.description, `properties description, ${language}`).toBe(
        SITE_ROUTE_COPY.propertiesForRent[language].description,
      );
    }
  });
});

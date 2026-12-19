/**
 * The agency's own words are shown as theirs, not as a broken translation.
 *
 * On an English page /car/22 renders the listing's stored Arabic - the make
 * «فيات», the category «كراء سيارة», the city «مراكش» - because that is what the
 * agency typed and translating a car model in their name would be worse. The
 * defect was that the page gave no sign of it, so a reader saw Arabic inside an
 * English page and read it as unfinished work.
 *
 * The rule: an Arabic-script value on a non-Arabic page is rendered RTL with
 * `lang="ar"` and carries a chip saying which language it is in.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { hasArabicScript } from "../client/src/components/StoredValue";

const read = (path: string) => readFileSync(resolve(import.meta.dirname, "..", path), "utf8");

describe("stored values keep their own language", () => {
  it("recognises Arabic script and only Arabic script", () => {
    expect(hasArabicScript("فيات")).toBe(true);
    expect(hasArabicScript("كراء سيارة")).toBe(true);
    expect(hasArabicScript("مراكش")).toBe(true);
    expect(hasArabicScript("Dacia Logan")).toBe(false);
    expect(hasArabicScript("Renault Clio 2019")).toBe(false);
    expect(hasArabicScript("")).toBe(false);
    expect(hasArabicScript(null)).toBe(false);
  });

  it("both listing detail pages render their title through it", () => {
    for (const page of ["client/src/pages/CarDetails.tsx", "client/src/pages/PropertyDetailWithVideo.tsx"]) {
      expect(read(page), `${page} does not label a stored title`).toContain("<StoredValue");
    }
  });

  it("labels it in the reader's language and lays it out RTL", () => {
    const source = read("client/src/components/StoredValue.tsx");
    expect(source).toContain('dir="rtl"');
    expect(source).toContain('lang="ar"');
    for (const label of ["بالعربية", "En arabe", "In Arabic"]) {
      expect(source, `missing the ${label} chip`).toContain(label);
    }
  });
});

import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cityLabel } from "../client/src/data/moroccoCities";

const read = (relative: string) => readFileSync(join(process.cwd(), relative), "utf8");

/**
 * Two measured defects from the 18 Dec audit:
 *  - /property/25 showed the stored Arabic city ("مراكش") on French and English
 *    pages while every other chip was localized;
 *  - the /admin page title was #1A1A1A on #0A192F, about 1.01:1.
 */
describe("city label and admin title", () => {
  const property = read("client/src/pages/PropertyDetailWithVideo.tsx");
  const admin = read("client/src/pages/AdminDashboard.tsx");

  it("localizes the city with the existing fixed-list mapper", () => {
    expect(cityLabel("مراكش", "fr")).toBe("Marrakech");
    expect(cityLabel("مراكش", "en")).toBe("Marrakech");
    expect(cityLabel("مراكش", "ar")).toBe("مراكش");
    expect(property).toContain("cityLabel(listing.city, language)");
  });

  it("keeps the admin header readable on the dark panel", () => {
    expect(admin).toContain('text-3xl font-black tracking-tight text-white');
    expect(admin).not.toContain('text-sm text-brand-panel-ink/70');
  });
});

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");
const read = (relativePath: string) => readFileSync(resolve(root, relativePath), "utf8");

/**
 * Contracts from the 2026-12-16 agency walkthrough: the four defects found by
 * signing up as a real agency and adding a first car on a phone.
 */
describe("agency walkthrough contracts", () => {
  it("sells agency signup on /become-agency, not a single property listing", () => {
    const onboarding = read("client/src/pages/AgencyOnboarding.tsx");
    expect(onboarding).not.toContain("سجل عقارك مجاناً");
    expect(onboarding).toContain("سجّل وكالتك مجاناً");
  });

  it("renders the phone fields left-to-right so an international number is not reversed in RTL", () => {
    const onboarding = read("client/src/pages/AgencyOnboarding.tsx");
    const phoneStart = onboarding.indexOf('id="agency-phone"');
    const whatsappStart = onboarding.indexOf('id="agency-whatsapp"');
    const phoneTag = onboarding.slice(phoneStart, onboarding.indexOf("/>", phoneStart));
    const whatsappTag = onboarding.slice(whatsappStart, onboarding.indexOf("/>", whatsappStart));
    expect(phoneTag).toContain('dir="ltr"');
    expect(whatsappTag).toContain('dir="ltr"');
  });

  it("defaults a new car and a new property to the agency's own city", () => {
    const dashboard = read("client/src/pages/AgencyDashboard.tsx");
    expect(dashboard).toContain("city: user?.agencyCity?.trim() || emptyCarForm.city");
    expect(dashboard).toContain("city: user?.agencyCity?.trim() || emptyPropertyForm.city");
    const routers = read("server/routers.ts");
    expect(routers).toContain("agencyCity: user.agencyCity,");
  });

  it("confirms a saved image upload inside the panel instead of only in a toast", () => {
    const upload = read("client/src/components/AdvancedMediaUpload.tsx");
    expect(upload).toContain("const [savedCount, setSavedCount] = useState(0);");
    expect(upload).toContain("setSavedCount(uploadedImages.length);");
    expect(upload).toContain("تم رفع {savedCount}");
    expect(upload).toContain("تم الرفع والحفظ ✓");
  });
});

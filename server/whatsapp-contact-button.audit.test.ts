import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { contactableWhatsAppNumber } from "../client/src/lib/whatsapp";

/**
 * A contact button that opens nothing is worse than no button: the customer taps
 * it, nothing happens, and concludes the site is broken. The car page's button
 * had a blank destination because it read only `whatsappNumber`, which is null
 * on every seeded listing; the property page fell back to `agencyPhone`, which
 * on the demo catalogue is the placeholder +212522000000.
 */
const read = (path: string) => readFileSync(resolve(__dirname, "..", path), "utf8");

describe("agency WhatsApp button", () => {
  it("has no destination for a demo listing, whatever number the row carries", () => {
    expect(contactableWhatsAppNumber({ isDemo: true, agencyPhone: "+212522000000" })).toBe("");
    expect(contactableWhatsAppNumber({ isDemo: true, whatsappNumber: "+212600000000" })).toBe("");
  });

  it("uses the published number first, then the alert number, then the agency line", () => {
    expect(contactableWhatsAppNumber({ isDemo: false, whatsappNumber: "+212611111111", agencyPhone: "+212522222222" })).toBe("+212611111111");
    expect(contactableWhatsAppNumber({ whatsappNumber: null, whatsappPhone: "+212633333333", agencyPhone: "+212522222222" })).toBe("+212633333333");
    expect(contactableWhatsAppNumber({ agencyPhone: "+212522222222" })).toBe("+212522222222");
    expect(contactableWhatsAppNumber({})).toBe("");
    expect(contactableWhatsAppNumber(null)).toBe("");
  });

  it("never renders the anchor without a destination, on either detail page", () => {
    for (const page of ["client/src/pages/CarDetails.tsx", "client/src/pages/PropertyDetailWithVideo.tsx"]) {
      const source = read(page);
      expect(source, `${page} does not use the helper`).toContain("contactableWhatsAppNumber(listing)");
      // The anchor is behind a truthiness check on the URL.
      expect(source, `${page} renders the button unconditionally`).toMatch(/whatsappUrl \? \(|whatsappUrl && \(/);
    }
  });

  it("keeps the explanation null when there is a destination", () => {
    // The desktop card and the phone bar print this sentence; it must be null,
    // not a string, on a listing that has a working number.
    const property = read("client/src/pages/PropertyDetailWithVideo.tsx");
    expect(property).toContain("const contactNote = whatsappUrl");
    expect(property).toMatch(/const contactNote = whatsappUrl\s*\? null/);
    expect(property).toContain("{contactNote && (");
  });

  it("says the listing is a demo rather than sitting there dead", () => {
    expect(read("client/src/pages/CarDetails.tsx")).toContain("demoContactNote");
    const property = read("client/src/pages/PropertyDetailWithVideo.tsx");
    expect(property).toContain("Annonce de démonstration : le contact avec l'agence n'est pas actif.");
    expect(property).toContain("هاد الإعلان عرض تجريبي، والتواصل مع الوكالة ماشي خدام فيه.");
  });
});

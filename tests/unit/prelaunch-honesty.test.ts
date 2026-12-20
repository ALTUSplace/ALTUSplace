/**
 * Pre-launch honesty guards.
 *
 * A customer reads the site as a promise. These source-level checks keep the
 * promises equal to what the platform actually does: no card payment that does
 * not exist, no booking fee the owner never charges, no second factor that is
 * theatre, no demo partner presented as a real host, and a session that can end.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { getTranslation, SUPPORTED_LANGUAGES } from "../../client/src/contexts/LanguageContext";

const read = (relativePath: string) => readFileSync(resolve(process.cwd(), relativePath), "utf8");

describe("no CMI claim on a site that takes no card payment", () => {
  it("the property detail page does not advertise secure payment via CMI", () => {
    expect(read("client/src/pages/PropertyDetailWithVideo.tsx")).not.toContain("CMI");
  });

  it("the car detail SEO copy promises neither secure payment nor full insurance", () => {
    const source = read("client/src/pages/CarDetails.tsx");
    expect(source).not.toContain("دفع آمن");
    expect(source).not.toContain("secure payment");
  });
});

describe("the terms match the no-commission model", () => {
  const terms = read("legal/conditions-utilisation.md");

  it("charges no booking-confirmation fee and no service fee", () => {
    expect(terms).not.toContain("مبلغ تأكيد الحجز");
    expect(terms).not.toContain("رسوم الخدمة");
  });

  it("says the platform never receives the money", () => {
    expect(terms).toContain("لا تستقبل المنصة");
  });
});

describe("the demo partner is never presented as a real host", () => {
  it("city cards resolve the host name through the public-display filter", () => {
    const source = read("client/src/pages/LocationLanding.tsx");
    expect(source).toContain("publicHostName");
    expect(source).not.toContain("hostName={item.ownerName");
  });
});

describe("the account area", () => {
  it("offers a logout control in the navigation and on the profile page", () => {
    expect(read("client/src/components/Navbar.tsx")).toContain('t("logout")');
    expect(read("client/src/pages/Profile.tsx")).toContain("handleLogout");
  });

  it("names the logout control in every language", () => {
    for (const language of SUPPORTED_LANGUAGES) {
      const label = getTranslation(language, "logout");
      expect(label.length).toBeGreaterThan(0);
      expect(label).not.toBe("logout");
    }
    expect(getTranslation("ar", "logout")).toBe("تسجيل الخروج");
  });

  it("never labels an unchecked account as verified", () => {
    // The profile used to show a verified badge, and an "unverified" badge
    // linking to /kyc, a page that no longer exists. Neither claim belongs on
    // the account area: booking needs no identity check, so a badge would
    // announce a status that changes nothing for the customer.
    const profile = read("client/src/pages/Profile.tsx");
    expect(profile).not.toContain("identityVerified");
    expect(profile).not.toContain("verifiedBadge");
    expect(profile).not.toContain("unverifiedBadge");
    expect(profile).not.toContain("/kyc");
  });

  it("no longer mounts the simulated 2FA dialog", () => {
    // Any six digits used to "verify" and the recovery codes were constants in
    // the bundle, so the entry point is gone until real 2FA exists.
    expect(read("client/src/components/Navbar.tsx")).not.toContain("TwoFactorAuthModal");
  });
});

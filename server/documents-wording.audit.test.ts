import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
import { translations } from "../shared/translations";
import { blogBlocks, blogPostCopyFor } from "../shared/blogCopy";

/**
 * No document is collected anywhere in the booking flow.
 *
 * Measured 2026-12-19: the FAQ said a car's ID and licence, and a property's ID,
 * were uploaded at the booking step. They are not — the agency checks the
 * licence and the identity card in person when the customer collects, and the
 * platform neither receives nor stores them. The FAQ was corrected that day and
 * the article body with it, but the same sentence survived in three less
 * visible places: the booking confirmation the customer sees last, the article's
 * meta description, and the card on the blog index. The last two are what a
 * search result shows before anyone opens the page, so they are the copy that
 * gets read most and reviewed least.
 *
 * These assertions are about the claim, not the word "document": the strings
 * that correctly say no document is uploaded stay, and the documents section is
 * checked to still say the documents are shown in person.
 */
const UPLOAD_CLAIM =
  /رفع الوثائق|رفع وثائق|رفع وثائقك|télévers|envoi des documents|envoyer les documents|uploading documents|sending your documents|documents uploaded/i;

const LANGUAGES = ["ar", "fr", "en"] as const;
const SLUGS = ["conditions-location-voiture-maroc", "reserver-voiture-en-ligne-maroc"] as const;

describe("nothing tells the customer to send documents", () => {
  it.each(LANGUAGES)("the booking confirmation, %s", (language) => {
    expect(translations[language].bookingConfirmationPending).not.toMatch(UPLOAD_CLAIM);
  });

  it.each(SLUGS)("every string in %s, every language", (slug) => {
    for (const language of LANGUAGES) {
      const copy = blogPostCopyFor(slug, language);
      expect(copy, `${slug}.${language} is missing`).toBeTruthy();
      expect(JSON.stringify(copy), `${slug}.${language} promises an upload`).not.toMatch(UPLOAD_CLAIM);
    }
  });

  it("the blog index cards do not promise one either", () => {
    const page = readFileSync(join(process.cwd(), "client/src/pages/BlogPage.tsx"), "utf8");
    expect(page).not.toMatch(UPLOAD_CLAIM);
  });

  it.each(LANGUAGES)("the documents section still says they are shown in person, %s", (language) => {
    const copy = blogPostCopyFor("conditions-location-voiture-maroc", language);
    expect(copy, language).toBeTruthy();
    const section = blogBlocks(copy!).find((block) => /الوثائق|documents/i.test(block.heading ?? ""));
    expect(section, `no documents section in ${language}`).toBeTruthy();
    expect(section!.body, `${language} does not say where the documents go`).toMatch(
      /عين المكان|en personne|in person/i,
    );
  });
});

describe("nothing tells the customer a booking waits for verification", () => {
  const legal = readFileSync(join(root, "shared/legalDocs.ts"), "utf8");
  const profileCopy = readFileSync(join(root, "client/src/lib/profileCopy.ts"), "utf8");
  const profilePage = readFileSync(join(root, "client/src/pages/Profile.tsx"), "utf8");

  it("does not say an account must be verified before booking", () => {
    expect(legal).not.toMatch(/متحقق منو قبل ما تحل مسار الحجز|doit être vérifié avant d'ouvrir le parcours|has to be verified before the booking flow opens/i);
  });

  it("says the documents are shown to the agency in person, in all three languages", () => {
    expect(legal).toMatch(/الوثائق كتعرضها للوكالة فعين المكان عند التسليم/);
    expect(legal).toMatch(/les documents se présentent à l'agence en personne, à la remise/);
    expect(legal).toMatch(/the documents are shown to the agency in person at handover/);
  });

  it("carries no verification badge in the profile copy", () => {
    expect(profileCopy).not.toContain("unverifiedBadge");
    expect(profileCopy).not.toContain("verifiedBadge");
  });

  it("links the profile to no verification page", () => {
    expect(profilePage).not.toContain('href="/kyc"');
  });

  it("keeps the deleted booking page deleted", () => {
    expect(() => readFileSync(join(root, "client/src/pages/Booking.tsx"), "utf8")).toThrow();
  });
});

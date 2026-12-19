import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The site collects no identity documents. The checkout has no file input, the
 * API stores nothing, and the customer shows the licence and the ID to the
 * agency in person. The published terms, the privacy policy and the booking
 * guide used to describe the opposite, which was worse than saying nothing.
 *
 * This test fails if that language comes back.
 */
const ROOT = resolve(__dirname, "..");
const LEGAL = readFileSync(resolve(ROOT, "legal", "conditions-utilisation.md"), "utf8");
const PRIVACY = readFileSync(resolve(ROOT, "legal", "politique-confidentialite.md"), "utf8");
// The article text moved into `client/src/data/blogCopy.json`, shared by the page
// and both prerenderers. The claim this test protects is unchanged; only the
// file that holds the words moved.
const BLOG = readFileSync(resolve(ROOT, "client", "src", "data", "blogCopy.json"), "utf8");

/** Phrases that only make sense if the platform receives or keeps documents. */
const UPLOAD_LANGUAGE: ReadonlyArray<readonly [string, string]> = [
  ["ar: uploads through the platform", "يرسل الزبون عبر المنصة"],
  ["ar: platform stores the documents", "تخزن الوثائق"],
  ["ar: retention", "ثلاثة أشهر"],
  ["ar: retention", "ثلاث أشهر"],
  ["fr: transmits through the platform", "transmet via la plateforme"],
  ["fr: documents conserved", "Les documents sont conservés"],
  ["fr: retention", "trois mois"],
  ["en: sends through the platform", "sends through the platform"],
  ["en: documents stored", "The documents are stored securely"],
  ["en: retention", "three months"],
  ["blog: attach at the booking step", "you attach your ID card"],
  ["blog: upload at the booking step", "vous joignez la carte d'identité"],
  ["blog: upload at the booking step", "كترفع بطاقة التعريف"],
  ["blog: documents you send", "The documents you send"],
];

describe("the legal documents match what the site actually does", () => {
  it.each(UPLOAD_LANGUAGE)("carries no %s", (_label, phrase) => {
    expect(LEGAL).not.toContain(phrase);
    expect(PRIVACY).not.toContain(phrase);
    expect(BLOG).not.toContain(phrase);
  });

  it("says the documents are shown to the agency in person, in all three languages", () => {
    for (const sentence of [
      // legal's wording, used verbatim: do not edit these strings here.
      "يقدم الزبون رخصة السياقة والبطاقة الوطنية أو جواز السفر إلى الوكالة شخصياً، وتتحقق الوكالة منها قبل إبرام عقد الكراء",
      "le client présente son permis de conduire et sa carte d'identité nationale ou son passeport directement à l'agence, en personne",
      "the customer presents their driving licence and their national identity card or passport directly to the agency, in person",
    ]) {
      expect(LEGAL, sentence.slice(0, 40)).toContain(sentence);
    }
  });

  it("gives the privacy policy its own sentence on identity documents, in all three languages", () => {
    // The retention clause was deleted, which on its own left the policy silent
    // about documents. Silence is not a statement, so it carries one now.
    for (const sentence of [
      "لا تجمع المنصة وثائق الهوية ولا تحتفظ بها: يقدم الزبون رخصة السياقة والبطاقة الوطنية أو جواز السفر إلى الوكالة عند تسليم السيارة، وتتحقق منها الوكالة مباشرة",
      "La plateforme ne collecte ni ne conserve de documents d'identité : le client présente son permis de conduire et sa carte d'identité nationale ou son passeport à l'agence lors de la remise du véhicule, et l'agence les vérifie directement",
      "The platform does not collect or keep identity documents: the customer presents their driving licence and national identity card or passport to the agency at handover, and the agency checks them directly",
    ]) {
      expect(PRIVACY, sentence.slice(0, 40)).toContain(sentence);
    }
  });

  it("keeps the article 6 heading and the blog section title", () => {
    expect(LEGAL).toContain("## 6. الوثائق والتحقق من الهوية");
    expect(BLOG).toContain("الوثائق فعين المكان");
  });
});

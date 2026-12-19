import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Fragment, createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { SITE_ROUTE_COPY } from "../shared/siteRouteCopy";
import {
  LEGAL_PENDING_NOTICE,
  renderLegalMarkdown,
  resolveLegalSection,
  splitLegalSections,
} from "../client/src/lib/legalDoc";

/**
 * Guards for the 2026-12-16 sweep: the terms page leaked an internal note,
 * printed both languages, and showed bracketed placeholders; the tab titles,
 * the assistant label and the refunds copy disagreed with the rest of the site.
 *
 * Every case below is a regression that was visible to a visitor.
 */

const root = resolve(import.meta.dirname, "..");
const read = (relativePath: string) => readFileSync(resolve(root, relativePath), "utf8");

const TERMS = read("legal/conditions-utilisation.md");

function html(body: string, language: "ar" | "fr" | "en"): string {
  return renderToStaticMarkup(createElement(Fragment, null, renderLegalMarkdown(body, language)));
}

describe("the terms page renders one clean document", () => {
  it("keeps the internal note out of the rendered output", () => {
    for (const language of ["ar", "fr", "en"] as const) {
      const { body, shownLanguage } = resolveLegalSection(TERMS, language);
      const markup = html(body, shownLanguage);
      expect(markup).not.toContain("legal department");
      expect(markup).not.toContain("Source:");
      expect(markup).not.toContain("<!--");
      expect(markup).not.toContain("{{");
    }
  });

  it("never renders a bracketed placeholder", () => {
    for (const language of ["ar", "fr", "en"] as const) {
      const { body, shownLanguage } = resolveLegalSection(TERMS, language);
      expect(html(body, shownLanguage)).not.toMatch(/\[[^\]]{1,60}\]/);
    }
  });

  it("shows the 'details being finalised' line instead", () => {
    for (const language of ["ar", "fr"] as const) {
      const { body, shownLanguage } = resolveLegalSection(TERMS, language);
      expect(html(body, shownLanguage)).toContain(LEGAL_PENDING_NOTICE[language].slice(0, 40));
    }
  });

  it("renders only the language the visitor chose", () => {
    const arabic = resolveLegalSection(TERMS, "ar");
    expect(arabic.shownLanguage).toBe("ar");
    expect(arabic.body).toContain("شروط الاستخدام");
    expect(arabic.body).not.toContain("Conditions d'utilisation");

    const french = resolveLegalSection(TERMS, "fr");
    expect(french.shownLanguage).toBe("fr");
    expect(french.body).toContain("Conditions d'utilisation");
    expect(french.body).not.toContain("شروط الاستخدام");
  });

  it("serves the English terms now that legal supplied them", () => {
    // Legal's English section landed on 2026-12-17: all ten articles, so an
    // English reader gets English rather than a fallback with a notice.
    const english = resolveLegalSection(TERMS, "en");
    expect(english.shownLanguage).toBe("en");
    expect(english.body).toContain("Terms of Use");
    expect(english.body).not.toContain("Conditions d'utilisation");
  });

  it("still falls back, and says so, for a document with no English version", () => {
    // A synthetic Arabic-only document: the privacy policy itself is trilingual
    // since 2026-12-17, and the fallback still has to hold for any document that
    // is not (server/legal-trilingual.audit.test.ts asserts the published ones).
    const arabicOnly = "<!-- lang:ar -->\n# عنوان\n\nنص عربي كافٍ للعرض.";
    const english = resolveLegalSection(arabicOnly, "en");
    expect(english.requestedLanguage).toBe("en");
    expect(english.shownLanguage).toBe("ar");
  });

  it("treats a document with no markers as one Arabic document", () => {
    const sections = splitLegalSections("# عنوان\n\nنص.");
    expect(Object.keys(sections)).toEqual(["ar"]);
  });
});

describe("the legal documents carry no placeholder text at all", () => {
  it.each([
    "legal/conditions-utilisation.md",
    "legal/politique-confidentialite.md",
    "legal/mentions-legales.md",
  ])("%s", (file) => {
    const source = read(file);
    const visible = source.replace(/<!--[\s\S]*?-->/g, "");
    expect(visible).not.toMatch(/\[…\]/);
    expect(visible).not.toMatch(/\[(nom|adresse|e-mail|téléphone|الاسم|العنوان|البريد|الهاتف)/);
  });
});

describe("a link that promises a page opens a page", () => {
  it("keeps /refunds-cancellations as a real route", () => {
    const app = read("client/src/App.tsx");
    expect(app).toContain('path="/refunds-cancellations"');
    expect(app).not.toMatch(/path="\/refunds-cancellations">\{\(\) => <Redirect/);
    expect(app).toContain("RefundsCancellationsPage");
  });

  it("serves /agency/login as the partner login, not an unknown agency", () => {
    const app = read("client/src/App.tsx");
    expect(app).toContain('path="/agency/login"');
    expect(app).toContain('initialMode="login"');
    // wouter matches in order: the login route must precede /agency/:id.
    expect(app.indexOf('path="/agency/login"')).toBeLessThan(app.indexOf('path="/agency/:id"'));
    // The edge classifier has to agree, or the URL 404s before React runs.
    expect(read("shared/routes/spaPaths.ts")).toContain('"/agency/login"');
  });
});

describe("mobile chrome does not collide", () => {
  it("gives the bottom-nav label one line and a shrink rule", () => {
    const css = read("client/src/index.css");
    const block = css.slice(css.indexOf(".mobile-bottom-nav__label"));
    const rule = block.slice(0, block.indexOf("}"));
    expect(rule).toContain("white-space: nowrap");
    expect(rule).toContain("text-overflow: ellipsis");
    expect(rule).not.toContain("overflow-wrap: anywhere");
  });

  it("uses short dedicated tab labels instead of page headings", () => {
    const nav = read("client/src/components/BottomNavigationBar.tsx");
    expect(nav).toContain('"navBookings"');
    expect(nav).toContain('"navProfile"');
    expect(nav).not.toContain('"myBookings"');
  });

  it("bounds the badge row on a listing card so a long label wraps", () => {
    expect(read("client/src/components/ui/ListingCard.tsx")).toContain("end-16 flex flex-wrap");
  });

  it("steps the assistant aside on detail pages that own the bottom bar", () => {
    expect(read("client/src/components/AIChatWidget.tsx")).toContain("/^\\/(car|property)\\//");
  });
});

describe("page chrome speaks the visitor's language", () => {
  it("has no hardcoded Arabic assistant label", () => {
    const widget = read("client/src/components/AIChatWidget.tsx");
    expect(widget).not.toContain("مساعد ALTUSplace الذكي");
    expect(widget).toContain('t(\'assistantLabel\')');
  });

  it("has no hardcoded Arabic back link on the legal page", () => {
    expect(read("client/src/pages/LegalDocPage.tsx")).not.toContain("العودة إلى الرئيسية");
    expect(read("client/src/pages/LegalDocPage.tsx")).toContain('t("backToHome")');
  });

  it.each([
    ["client/src/pages/Home.tsx", "HOME_SEO[language]"],
    ["client/src/pages/Login.tsx", 't("loginSeoTitle")'],
    ["client/src/pages/About.tsx", "copy.seoTitle"],
    ["client/src/pages/AgencyOnboarding.tsx", 't("partnerSeoTitle")'],
  ])("%s picks its title from the language", (file, marker) => {
    expect(read(file)).toContain(marker);
  });

  it("the search page picks its title from the language, and not from a block of its own", () => {
    // This row used to assert `SEARCH_SEO[language]` inside Search.tsx. The
    // metadata moved to `client/src/lib/searchCopy.ts` so the prerenderer reads
    // the same strings; what this guard exists for is that the page still takes
    // its title per language and does not grow a second, hardcoded SEO block
    // beside the shared one.
    const page = read("client/src/pages/Search.tsx");
    const copy = read("client/src/lib/searchCopy.ts");
    expect(page, "Search.tsx no longer reads the copy module").toContain("searchCopy(language)");
    expect(page, "Search.tsx grew a hardcoded SEO block again").not.toContain("SEARCH_SEO");
    expect(copy, "searchCopy.ts no longer reads from the shared route copy module").toContain(
      'import { SITE_ROUTE_COPY } from "@shared/siteRouteCopy";',
    );
    expect(copy, "searchCopy.ts no longer shares the search copy with the prerenderer").toContain(
      "= SITE_ROUTE_COPY.search",
    );
    for (const lang of ["ar", "fr", "en"] as const) {
      expect(SITE_ROUTE_COPY.search[lang].title, `shared search copy is missing ${lang} title`).toBeTruthy();
      expect(SITE_ROUTE_COPY.search[lang].description, `shared search copy is missing ${lang} description`).toBeTruthy();
    }
  });

  it("keeps the privacy and legal-notice headings translated", () => {
    expect(read("client/src/pages/PolitiqueConfidentialite.tsx")).toContain("Politique de confidentialité");
    expect(read("client/src/pages/MentionsLegales.tsx")).toContain("Mentions légales");
  });
});

describe("the copy tells one story", () => {
  // The dictionary moved to `shared/translations.ts` so the prerenderers can
  // read it; the assertion is about the words, not about which file holds them.
  const i18n = read("shared/translations.ts");

  // The 48-hour window this used to assert did not exist in the code: the only
  // boundary in `shared/bookingCancellation.ts` is the rental start, so the copy
  // now states that boundary and nothing else. The assertions below are the rule
  // the code actually applies, in each language, and the old window is gone.
  it("states the cancellation rule the code applies, in all three languages", () => {
    const answers = i18n.match(/faqAnswer4: "[^"]*"/g) ?? [];
    expect(answers).toHaveLength(3);
    for (const answer of answers) {
      expect(answer, "a fixed number of hours is not the rule").not.toMatch(/48|24|72/);
    }
    expect(i18n).not.toContain("24 ساعة");
    expect(i18n).not.toContain("24 heures");
    expect(i18n).not.toContain("24 hours");
    // Until the rental starts, cancel from your bookings; after that, support.
    expect(answers.filter((answer) => /حجوزاتي/.test(answer))).toHaveLength(1);
    expect(answers.filter((answer) => /Mes réservations/.test(answer))).toHaveLength(1);
    expect(answers.filter((answer) => /from your bookings/.test(answer))).toHaveLength(1);
    expect(answers.filter((answer) => /الدعم|support|assistance/i.test(answer))).toHaveLength(3);
  });

  it("states the same rule on the booking bar, the listing and the terms", () => {
    // One boundary, three surfaces: the rental start. The bar and the listing
    // carry the sentence, the terms carry the same sentence in article 5.
    // Comments are not shipped copy: a comment that explains the old window is
    // gone is the opposite of a claim, so the match runs over the code and the
    // strings, not over the notes beside them.
    const shipped = (source: string) =>
      source
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "");
    const bar = shipped(read("client/src/components/ui/BookingWidget.tsx"));
    const listing = shipped(read("client/src/pages/CarDetails.tsx"));
    expect(bar).not.toMatch(/48 ساعة|48 heures|48 hours/);
    expect(listing).not.toMatch(/48 ساعة|48 heures|48 hours/);
    expect(TERMS).not.toMatch(/48 ساعة|48 heures|48 hours/);
    // The rule itself, where a visitor reads it: the rental start is the line.
    expect(bar).toContain("الإلغاء ممكن حتى بداية الكراء");
    expect(listing).toContain("الإلغاء ممكن حتى بداية الكراء");
    expect(TERMS).toContain("حتى تبدأ مدة الكراء");
    expect(TERMS).toContain("jusqu'au début de la location");
    expect(TERMS).toContain("until the rental starts");
  });

  it("claims no platform fee anywhere in the refunds copy", () => {
    const disclosure = read("client/src/lib/legalDisclosure.ts");
    // The old copy sold a "confirmation fee" the platform never charged.
    expect(disclosure).not.toContain("rémunèrent le service technique");
    expect(disclosure).not.toContain("رسوم الخدمة التقنية");
    expect(disclosure).not.toContain("The confirmation fee paid on the platform");
    expect(disclosure).toContain("aucune commission");
  });

  it("does not promise a CMI payment integration or insurance it does not run", () => {
    expect(i18n).not.toContain("collaborons avec le CMI");
    expect(i18n).not.toContain("كلها مؤمّنة");
    expect(i18n).not.toContain("toutes assurées");
    expect(i18n).not.toContain("all insured");
  });
});

describe("the sitemap only advertises fresh pages", () => {
  /**
   * The window is deliberately short. A listing deleted at 09:00 was still
   * being served for up to an hour, because the listings sub-sitemap, the
   * prerendered pages and the platform header rule each carried a one-hour
   * window. Do not restore the hour: it is not a cache budget, it is how long
   * a deleted listing keeps answering 200 with its own title and JSON-LD.
   *
   * The function header and the vercel.json rule have to agree. When they
   * disagree the platform rule wins on the wire and the function's header is
   * never seen, which is what made the first attempt at this fix do nothing.
   */
  const WINDOW = "public, max-age=60, s-maxage=60, stale-while-revalidate=300";

  it("sets an explicit short window on the listings sub-sitemap", () => {
    const sitemap = read("server/_core/sitemap.ts");
    expect(sitemap).toContain(WINDOW);
    expect(sitemap).not.toContain("s-maxage=3600");
    expect(sitemap).not.toContain("s-maxage=86400");
  });

  it("keeps the vercel.json sitemap rule and the function header on the same window", () => {
    const config = JSON.parse(read("vercel.json")) as {
      headers?: { source: string; headers: { key: string; value: string }[] }[];
    };
    const rule = (config.headers ?? []).find((entry) => entry.source.startsWith("/api/(sitemap"));
    expect(rule).toBeDefined();
    const cacheControl = rule?.headers.find((header) => header.key.toLowerCase() === "cache-control");
    expect(cacheControl?.value).toBe(WINDOW);
  });

  it("does not restore the one-hour window on prerendered pages", () => {
    const middleware = read("middleware.ts");
    expect(middleware).toContain("max-age=60");
    expect(middleware).not.toContain("s-maxage=3600");
  });
});

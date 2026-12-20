/**
 * The long-term rental section: one page, three languages, a lead that is
 * stored before it is emailed.
 *
 * Kamal asked for it on 20 December 2026 («خانة بوحدها»): the request goes to
 * the site's inbox and he intermediates with the agencies. These checks cover
 * the parts that would fail silently: a language that renders another
 * language's words, a page missing from the sitemap, a URL the router does not
 * declare (a real 404 for a link in the header), and a submit path that could
 * promise an email the deployment cannot send.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  LONG_TERM_RENTAL_COPY,
  LONG_TERM_RENTAL_LOCALES,
  longTermRentalAlternates,
  longTermRentalLocaleFromPath,
  longTermRentalPath,
} from "../shared/longTermRental";
import { STATIC_PAGES } from "../shared/sitemap";
import { SPA_STATIC_ROUTES, classifySpaPath } from "../shared/routes/spaPaths";
import { resolveRouteMetadata } from "./_core/prerender";

const root = resolve(__dirname, "..");
const read = (path: string) => readFileSync(resolve(root, path), "utf8");

/** Words that only Darija uses. The site's Arabic register is MSA. */
const DARIJA_MARKERS = ["كيفاش", "دابا", "بغيت", "ديال", "واخا", "كتلقى", "ديالي", "شنو"];

describe("long-term rental copy", () => {
  it("has every field filled in all three languages", () => {
    for (const locale of LONG_TERM_RENTAL_LOCALES) {
      const copy = LONG_TERM_RENTAL_COPY[locale];
      for (const [key, value] of Object.entries(copy)) {
        if (key === "errors") {
          for (const [errorKey, message] of Object.entries(copy.errors)) {
            expect(typeof message, `${locale}.errors.${errorKey}`).toBe("string");
            expect(message.trim().length, `${locale}.errors.${errorKey}`).toBeGreaterThan(0);
          }
          continue;
        }
        if (Array.isArray(value)) {
          expect(value.length, `${locale}.${key}`).toBeGreaterThan(0);
          for (const entry of value) expect(entry.trim().length, `${locale}.${key}`).toBeGreaterThan(0);
          continue;
        }
        expect(typeof value, `${locale}.${key}`).toBe("string");
        expect(String(value).trim().length, `${locale}.${key}`).toBeGreaterThan(0);
      }
    }
  });

  it("writes the Arabic page in Modern Standard Arabic, not Darija", () => {
    const arabic = JSON.stringify(LONG_TERM_RENTAL_COPY.ar);
    for (const marker of DARIJA_MARKERS) {
      expect(arabic, `the Arabic copy contains the Darija word ${marker}`).not.toContain(marker);
    }
  });

  it("makes no promise about speed, price or how many agencies there are", () => {
    for (const locale of LONG_TERM_RENTAL_LOCALES) {
      const copy = LONG_TERM_RENTAL_COPY[locale];
      const text = JSON.stringify(copy).toLowerCase();
      // A promised reply time, a guaranteed price or a count of agencies is
      // exactly what this page cannot know. The page may SAY there is no
      // instant answer (and does), so only the affirmative promises are banned.
      for (const forbidden of [
        "رد خلال",
        "خلال 24",
        "خلال ٢٤",
        "ضمان أفضل",
        "réponse sous",
        "sous 24",
        "garanti",
        "within 24",
        "guaranteed",
      ]) {
        expect(text, `${locale} promises "${forbidden}"`).not.toContain(forbidden);
      }
    }
  });
});

describe("long-term rental URLs", () => {
  it("uses the site's locale convention: Arabic unprefixed", () => {
    expect(longTermRentalPath("ar")).toBe("/long-term-rental");
    expect(longTermRentalPath("fr")).toBe("/fr/long-term-rental");
    expect(longTermRentalPath("en")).toBe("/en/long-term-rental");
  });

  it("reads the locale back out of each URL", () => {
    expect(longTermRentalLocaleFromPath("/long-term-rental")).toBe("ar");
    expect(longTermRentalLocaleFromPath("/fr/long-term-rental")).toBe("fr");
    expect(longTermRentalLocaleFromPath("/en/long-term-rental/")).toBe("en");
    expect(longTermRentalLocaleFromPath("/fr/long-term-rental?x=1")).toBe("fr");
    expect(longTermRentalLocaleFromPath("/car/22")).toBeNull();
    expect(longTermRentalLocaleFromPath("/long-term-rentals")).toBeNull();
  });

  it("declares the three siblings plus x-default on the Arabic page", () => {
    expect(longTermRentalAlternates()).toEqual([
      { hreflang: "ar", path: "/long-term-rental" },
      { hreflang: "fr", path: "/fr/long-term-rental" },
      { hreflang: "en", path: "/en/long-term-rental" },
      { hreflang: "x-default", path: "/long-term-rental" },
    ]);
  });

  it("is a known SPA path, so the middleware serves the app instead of a 404", () => {
    for (const locale of LONG_TERM_RENTAL_LOCALES) {
      const path = longTermRentalPath(locale);
      expect(SPA_STATIC_ROUTES).toContain(path);
      expect(classifySpaPath(path)).toBe("known");
    }
  });

  it("is declared by the router, which the SPA classifier mirrors", () => {
    const app = read("client/src/App.tsx");
    for (const locale of LONG_TERM_RENTAL_LOCALES) {
      expect(app).toContain(`path="${longTermRentalPath(locale)}"`);
    }
  });

  it("is in the sitemap with its siblings, in all three languages", () => {
    for (const locale of LONG_TERM_RENTAL_LOCALES) {
      const page = STATIC_PAGES.find((entry) => entry.path === longTermRentalPath(locale));
      expect(page, `sitemap entry for ${longTermRentalPath(locale)}`).toBeDefined();
      const alternates = page?.alternates ?? [];
      expect(alternates.map((alternate) => alternate.path)).toEqual([
        "/long-term-rental",
        "/fr/long-term-rental",
        "/en/long-term-rental",
        "/long-term-rental",
      ]);
    }
  });
});

describe("long-term rental prerender", () => {
  it("serves each URL in its own language, with its own words and canonical", async () => {
    const cases = [
      { path: "/long-term-rental", lang: "ar", dir: "rtl", heading: LONG_TERM_RENTAL_COPY.ar.heading },
      { path: "/fr/long-term-rental", lang: "fr", dir: "ltr", heading: LONG_TERM_RENTAL_COPY.fr.heading },
      { path: "/en/long-term-rental", lang: "en", dir: "ltr", heading: LONG_TERM_RENTAL_COPY.en.heading },
    ] as const;

    for (const testCase of cases) {
      const metadata = await resolveRouteMetadata(testCase.path, "https://altusplace.vercel.app");
      expect(metadata.title).toContain(LONG_TERM_RENTAL_COPY[testCase.lang].title);
      expect(metadata.description).toBe(LONG_TERM_RENTAL_COPY[testCase.lang].description);
      expect(metadata.lang).toBe(testCase.lang);
      expect(metadata.dir).toBe(testCase.dir);
      expect(metadata.canonical).toBe(`https://altusplace.vercel.app${testCase.path}`);
      expect(metadata.robots).toContain("index");
      expect(metadata.bodyHtml).toContain(testCase.heading);
      expect(metadata.alternates?.map((alternate) => alternate.hreflang)).toEqual(["ar", "fr", "en", "x-default"]);
      expect(metadata.notFound).toBeUndefined();
    }
  });

  it("does not serve the Arabic title on the French page", async () => {
    const french = await resolveRouteMetadata("/fr/long-term-rental", "https://altusplace.vercel.app");
    expect(french.bodyHtml).not.toContain(LONG_TERM_RENTAL_COPY.ar.heading);
    expect(french.title).not.toContain(LONG_TERM_RENTAL_COPY.ar.title);
  });
});

describe("long-term rental lead", () => {
  it("stores the lead before it emails, and records what the email did", () => {
    const source = read("server/longTermRentalLeads.ts");
    const insertAt = source.indexOf(".insert(longTermRentalLeads)");
    const sendAt = source.indexOf("await send(");
    expect(insertAt).toBeGreaterThan(-1);
    expect(sendAt).toBeGreaterThan(-1);
    // The row must be written first: an email-only lead dies with the provider.
    expect(insertAt).toBeLessThan(sendAt);
    expect(source).toContain("emailStatus");
    expect(source).toContain("emailSentAt");
    // Neither surviving is an error, never a silent success.
    expect(source).toContain("LongTermLeadNotDeliveredError");
  });

  it("goes to the platform inbox and is rate-limited", () => {
    const router = read("server/routers.ts");
    expect(router).toContain("longTermRental: router({");
    expect(router).toContain('spamGuard("longTermLead")');
    const security = read("server/_core/security.ts");
    expect(security).toContain("longTermLead:");
    const notification = read("server/notificationService.ts");
    // The address is the platform inbox, not a per-agency one.
    expect(notification).toContain("contact.altusplace@gmail.com");
  });

  it("ships the table its migration creates", () => {
    const journal = JSON.parse(read("drizzle/meta/_journal.json")) as { entries: Array<{ tag: string }> };
    const tags = journal.entries.map((entry) => entry.tag);
    expect(tags).toContain("0029_long_term_rental_leads");
    const migration = read("drizzle/0029_long_term_rental_leads.sql");
    expect(migration).toContain("CREATE TABLE IF NOT EXISTS long_term_rental_leads");
    expect(migration).toContain("email_status");
    const schema = read("drizzle/schema.ts");
    expect(schema).toContain('pgTable("long_term_rental_leads"');
  });

  it("never touches the booking flow, the search filters or the listing model", () => {
    const router = read("server/routers.ts");
    const start = router.indexOf("longTermRental: router({");
    const end = router.indexOf("  reviews: router({", start);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const block = router.slice(start, end);
    for (const forbidden of ["listings", "bookings", "pricePerDay", "listingId"]) {
      expect(block, `the long-term rental router references ${forbidden}`).not.toContain(forbidden);
    }
  });
});

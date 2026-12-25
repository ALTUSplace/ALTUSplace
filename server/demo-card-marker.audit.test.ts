import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderListingCards } from "./_core/prerender";
import { DEMO_OWNER_OPENIDS } from "./listingOwnerFlags";

/**
 * A demo listing says so in the server-rendered card too.
 *
 * The demo chip is a React component, so the offer list a crawler reads
 * (`renderListingCards`) carried titles, cities and prices and no word that the
 * row is seeded sample data — the browser showed a warning and the HTML did not.
 * Measured 2026-12-25.
 */
const root = resolve(import.meta.dirname, "..");
const read = (path: string) => readFileSync(resolve(root, path), "utf8");

const row = (id: number, ownerOpenId: string | null, title: string) => ({
  id,
  title,
  city: "الدار البيضاء",
  category: "car",
  pricePerDay: 300,
  pricePerMonth: null,
  imageUrl: "/storage/x.png",
  images: null,
  ownerOpenId,
});

describe("the server-rendered listing card marks a demo row", () => {
  it("says it is sample data, with the same word the browser uses", () => {
    const html = renderListingCards([row(1, DEMO_OWNER_OPENIDS[0], "Dacia Logan")], "car");
    expect(html).toContain("عرض تجريبي");
    expect(html).toContain("بيانات نموذجية");
  });

  it("covers the last card in the list, not only the first", () => {
    const rows = [
      row(1, DEMO_OWNER_OPENIDS[0], "First car"),
      row(2, DEMO_OWNER_OPENIDS[1], "Middle car"),
      row(3, DEMO_OWNER_OPENIDS[0], "Last car"),
    ];
    const html = renderListingCards(rows, "car");
    expect(html.split("عرض تجريبي").length - 1).toBe(3);
    // The marker sits inside each article, after that article's own link.
    const lastArticle = html.slice(html.lastIndexOf("<article>"));
    expect(lastArticle).toContain("Last car");
    expect(lastArticle).toContain("عرض تجريبي");
  });

  it("says nothing on a real agency's listing", () => {
    const html = renderListingCards([row(9, "partner-real-agency", "Real car")], "car");
    expect(html).not.toContain("عرض تجريبي");
    expect(html).not.toContain("بيانات نموذجية");
  });

  it("keys the marker on the owner's openId, the same flag as everywhere else", () => {
    const source = read("server/_core/prerender.ts");
    expect(source).toContain("listingOwnerFlags({ openId: row.ownerOpenId }).isDemo");
    // The column has to be in the card list's own query, not only in the detail
    // page's: the first version of this fix added it to the wrong select and the
    // marker never reached the page (caught live, 2026-12-25).
    const listStart = source.indexOf("async function visibleListings(");
    const listBlock = source.slice(listStart, source.indexOf("function listingPrice(", listStart));
    expect(listBlock).toContain("ownerOpenId: users.openId");
  });

  it("marks the listing's structured data as well", () => {
    const source = read("server/_core/prerender.ts");
    expect(source).toContain("...(isDemo ? { disambiguatingDescription: DEMO_BODY_NOTICE } : {})");
  });
});

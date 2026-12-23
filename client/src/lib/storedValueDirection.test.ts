import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

/**
 * Arabic stored values rendered on a French or English page.
 *
 * The agency types its copy in Arabic, and the site shows those words as
 * authored. What went wrong was the direction: a paragraph in an LTR block gets
 * an LTR base direction, so the sentence's final full stop jumped to the right
 * edge - the wrong end for a reader going right to left - and a value mixing
 * scripts (`داسيا داستر 2022 — كراء سيارة SUV`, the plate `12345-أ-6`) had its
 * runs reordered. Measured on the live site: the same string laid out under
 * `dir="rtl"` and under the page's LTR default produced two different visual
 * orders.
 *
 * The fix is `dir="auto"` on the element that holds the stored text: the
 * browser then takes the base direction from the value's first strong
 * character, so Arabic copy lays out as Arabic and a French-first value keeps
 * its own direction.
 *
 * A source guard, because the defect is invisible to a unit render: jsdom does
 * not run the bidi algorithm, so only the markup can be asserted here. The live
 * check is separate.
 */
const ROOT = path.resolve(import.meta.dirname, "../../..");

/** The places a stored value reaches a visitor, and the attribute each must carry. */
const SITES: Array<{ file: string; needle: string; why: string }> = [
  {
    file: "src/components/ui/ListingCard.tsx",
    needle: '<span className="line-clamp-1" dir="auto">{displayCity}</span>',
    why: "the city chip on every listing card",
  },
  {
    file: "src/components/BreadcrumbNav.tsx",
    needle: '<span dir="auto">{item.label}</span>',
    why: "the current page's name, which is the listing title",
  },
  {
    file: "src/pages/PropertyDetailWithVideo.tsx",
    needle: 'dir="auto"',
    why: "the owner's description paragraph",
  },
];

describe("Arabic stored values keep their own direction", () => {
  for (const site of SITES) {
    it(`${site.why} sets dir=auto`, () => {
      const source = fs.readFileSync(path.join(ROOT, "client", site.file), "utf8");
      expect(source).toContain(site.needle);
    });
  }

  it("the property description carries the attribute on the paragraph, not a bare text node", () => {
    const source = fs.readFileSync(
      path.join(ROOT, "client/src/pages/PropertyDetailWithVideo.tsx"),
      "utf8",
    );
    // The paragraph that renders {description} must carry dir="auto" itself;
    // an attribute on a wrapper higher up would leave the block LTR.
    const paragraph = source.slice(source.indexOf("{description}") - 400, source.indexOf("{description}"));
    expect(paragraph).toContain('dir="auto"');
  });

  it("the car page city badge and city cell both carry it", () => {
    const source = fs.readFileSync(path.join(ROOT, "client/src/pages/CarDetails.tsx"), "utf8");
    expect(source).toContain('border-border-default" dir="auto">');
    expect(source).toContain('<div className="text-xs font-bold text-ink-primary" dir="auto">{car.cityName}</div>');
  });
});

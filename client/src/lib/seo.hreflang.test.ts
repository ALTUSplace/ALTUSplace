import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SITE_URL, applyLocales } from "./seo";

/**
 * x-default names the page Google serves when no language matches. On a page
 * with siblings that is the site's default language, not the page you are on.
 *
 * These tests run on a minimal fake document because the suite's environment is
 * node and `applyLocales` only touches `document.head` and `document.createElement`.
 */
type FakeEl = { tagName: string; attrs: Record<string, string>; remove(): void };

function makeDocument() {
  const head: FakeEl[] = [];

  const matches = (el: FakeEl, selector: string): boolean => {
    const linkRel = selector.match(/^link\[rel="([^"]+)"\](?:\[hreflang="([^"]+)"\]|:not\(\[hreflang\]\))?$/);
    if (linkRel) {
      if (el.tagName !== "link" || el.attrs.rel !== linkRel[1]) return false;
      if (linkRel[2] !== undefined) return el.attrs.hreflang === linkRel[2];
      return el.attrs.hreflang === undefined;
    }
    const meta = selector.match(/^meta\[(name|property)="([^"]+)"\]$/);
    if (meta) return el.tagName === "meta" && el.attrs[meta[1]] === meta[2];
    throw new Error(`fake DOM cannot parse selector: ${selector}`);
  };

  const document = {
    head: {
      querySelector: (selector: string) => head.find((el) => matches(el, selector)) ?? null,
      appendChild: (el: FakeEl) => head.push(el),
    },
    // Property writes (`el.href = ...`, `el.rel = ...`) have to land in the same
    // attribute map the selectors read, or the fake DOM silently records nothing.
    createElement: (tagName: string): FakeEl => {
      const attrs: Record<string, string> = {};
      const el = {
        tagName,
        attrs,
        remove() {
          const index = head.indexOf(el);
          if (index >= 0) head.splice(index, 1);
        },
        setAttribute(name: string, value: string) {
          attrs[name] = value;
        },
      } as FakeEl & Record<string, unknown>;
      for (const prop of ["rel", "hreflang", "href", "content"]) {
        Object.defineProperty(el, prop, {
          get: () => attrs[prop],
          set: (value: string) => {
            attrs[prop] = value;
          },
        });
      }
      return el as FakeEl;
    },
    querySelectorAll: (selector: string) => {
      if (selector === 'link[rel="alternate"][hreflang]') {
        return head.filter((el) => el.tagName === "link" && el.attrs.rel === "alternate" && el.attrs.hreflang !== undefined);
      }
      throw new Error(`fake DOM cannot parse selector: ${selector}`);
    },
  };

  return { document, head };
}

let fake: ReturnType<typeof makeDocument>;

beforeEach(() => {
  fake = makeDocument();
  (globalThis as unknown as { document: unknown }).document = fake.document;
});

afterEach(() => {
  delete (globalThis as unknown as { document?: unknown }).document;
});

const hrefsFor = (hreflang: string) =>
  fake.head.filter((el) => el.attrs.rel === "alternate" && el.attrs.hreflang === hreflang).map((el) => el.attrs.href);

const routeAlternates = [
  { hreflang: "ar", path: "/route/casablanca-marrakech" },
  { hreflang: "fr", path: "/fr/route/casablanca-marrakech" },
  { hreflang: "en", path: "/en/route/casablanca-marrakech" },
  { hreflang: "x-default", path: "/route/casablanca-marrakech" },
] as const;

describe("applyLocales x-default", () => {
  it("takes x-default from the alternates, not from the page's own canonical", () => {
    applyLocales("fr", "/fr/route/casablanca-marrakech", [...routeAlternates]);
    expect(hrefsFor("x-default")).toEqual([`${SITE_URL}/route/casablanca-marrakech`]);
    expect(hrefsFor("fr")).toEqual([`${SITE_URL}/fr/route/casablanca-marrakech`]);
    expect(hrefsFor("en")).toEqual([`${SITE_URL}/en/route/casablanca-marrakech`]);
    expect(hrefsFor("ar")).toEqual([`${SITE_URL}/route/casablanca-marrakech`]);
  });

  it("keeps x-default on the canonical when the page has no siblings", () => {
    applyLocales("ar", "/about", []);
    expect(hrefsFor("x-default")).toEqual([`${SITE_URL}/about`]);
  });

  it("falls back to the Arabic sibling when the alternates carry no x-default", () => {
    applyLocales("en", "/en/route/casablanca-marrakech", routeAlternates.filter((a) => a.hreflang !== "x-default"));
    expect(hrefsFor("x-default")).toEqual([`${SITE_URL}/route/casablanca-marrakech`]);
  });

  it("leaves exactly one x-default after two calls with different paths", () => {
    applyLocales("fr", "/fr/route/casablanca-marrakech", [...routeAlternates]);
    applyLocales("en", "/en/route/casablanca-marrakech", [...routeAlternates]);
    expect(hrefsFor("x-default")).toHaveLength(1);
    expect(hrefsFor("x-default")).toEqual([`${SITE_URL}/route/casablanca-marrakech`]);
  });
});

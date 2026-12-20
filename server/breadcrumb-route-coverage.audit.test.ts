import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ROUTE_NAMES, humaniseSegment } from "../client/src/lib/breadcrumbRoutes";

/**
 * The class of bug, not the page that was reported.
 *
 * Three rounds of this defect each fixed one page: "Property" in an Arabic trail
 * because `/property` was missing from the map, "City" because `/city` was, and
 * "Booking Steps" because a 404 under `/blog` was humanised into a crumb. This
 * test walks every route the router declares and checks every crumb it would
 * produce, in all three languages.
 */
const read = (path: string) => readFileSync(resolve(__dirname, "..", path), "utf8");
const app = read("client/src/App.tsx");

/** Every route path declared in the router, with `:params` replaced by a sample. */
function routerPaths(): string[] {
  const paths = new Set<string>();
  for (const match of app.matchAll(/<Route path=(?:"([^"]+)"|\{"([^"]+)"\})/g)) {
    const raw = match[1] ?? match[2];
    if (!raw || raw.includes("*")) continue;
    paths.add(raw.replace(/:([a-zA-Z]+)/g, (_all: string, name: string) => (name === "id" ? "1" : "sample")));
  }
  return [...paths].sort();
}

/** Cumulative ancestor paths of a route, as the breadcrumb builds them. */
function crumbs(path: string): string[] {
  // The locale prefix is not a crumb of its own; the component skips it.
  const segments = path.split("/").filter(Boolean).filter((segment, index) => !(index === 0 && /^(fr|en)$/.test(segment)));
  const out: string[] = [];
  let current = "";
  for (const segment of segments) {
    current += `/${segment}`;
    out.push(current);
  }
  return out;
}

/** Detail pages whose label is produced in code, not from the map. */
const DYNAMIC_FAMILIES = [/^\/car\/[^/]+$/, /^\/property\/[^/]+$/, /^\/agency\/[^/]+$/, /^\/blog\/[^/]+$/, /^\/city\/[^/]+$/, /^\/route\/[^/]+$/, /^\/locations\/[^/]+$/, /^\/properties\/for-rent\/[^/]+$/, /^\/messages\/[^/]+$/, /^\/voucher\/[^/]+$/, /^\/reset-password\/[^/]+$/];

describe("every crumb the router can produce", () => {
  const paths = routerPaths();

  it("found the router's routes", () => {
    expect(paths.length).toBeGreaterThan(20);
    expect(paths).toContain("/city/sample");
    expect(paths).toContain("/car/1");
  });

  it("resolves from the language map, not from a humanised slug", () => {
    const offenders: string[] = [];
    for (const route of paths) {
      for (const crumb of crumbs(route)) {
        const segment = crumb.split("/").filter(Boolean).pop() ?? "";
        const mapped = ROUTE_NAMES[crumb];
        const dynamic = DYNAMIC_FAMILIES.some((pattern) => pattern.test(crumb));
        if (!mapped && !dynamic) {
          offenders.push(`${crumb} (from ${route}) has no label`);
        }
        // A crumb whose label would be the humanised segment is the bug itself.
        if (!mapped && !dynamic && humaniseSegment(segment) === segment) {
          offenders.push(`${crumb} falls through to the slug`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it("never leaves a family path with only one or two languages", () => {
    const incomplete = Object.entries(ROUTE_NAMES)
      .filter(([, labels]) => !labels.ar?.trim() || !labels.fr?.trim() || !labels.en?.trim())
      .map(([path]) => path);
    expect(incomplete).toEqual([]);
  });

  it("keeps the families that were reported today in the map", () => {
    for (const path of ["/city", "/property", "/car", "/blog", "/route", "/faq", "/locations"]) {
      expect(Object.keys(ROUTE_NAMES), path).toContain(path);
    }
  });
});

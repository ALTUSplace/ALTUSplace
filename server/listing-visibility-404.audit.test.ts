/**
 * A listing a customer cannot see must 404 for a crawler too.
 *
 * The lookup in `listingMetadata` filters on the public statuses, so a deleted or
 * unpublished row returns no row and the route answers 404 - the same answer
 * `/car/9999` gets. What this file holds is the branch behaviour on both sides of
 * that lookup, with the database replaced by a stub: a row that comes back gets a
 * page with a body, and no row gets nothing at all (which the route turns into a
 * real 404, not the SPA shell).
 *
 * What it cannot prove: that the SQL itself filters. That is asserted at source
 * level below, and the live proof is /car/30 answering 404 from the origin while
 * the deleted row is gone.
 */
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const state = vi.hoisted(() => ({ rows: [] as unknown[] }));

vi.mock("./db", () => {
  // `.where()` is the end of a chain in `ratingSummary`, which awaits it there;
  // `.limit()` is the end in `listingMetadata`. Only the terminal is thenable -
  // making the root thenable makes `await getDb()` unwrap to the rows.
  const terminal = {
    limit: async () => state.rows,
    then: (resolvePromise: (value: unknown) => unknown) => Promise.resolve(state.rows).then(resolvePromise),
  };
  const chain: Record<string, unknown> = {
    select: () => chain,
    from: () => chain,
    leftJoin: () => chain,
    orderBy: () => chain,
    where: () => terminal,
  };
  return { getDb: async () => chain };
});

const { listingMetadata } = await import("./_core/prerender");

const ROW = {
  title: "Dacia Logan 2019",
  description: "سيارة اقتصادية للكراء في الدار البيضاء.",
  pricePerDay: "250.00",
  pricePerMonth: null,
  imageUrl: "https://altusplace.vercel.app/storage/car-30.jpg",
  images: [],
  category: "car",
  city: "الدار البيضاء",
  lat: 33.5731,
  lng: -7.5898,
  propertyType: null,
  rooms: null,
  area: null,
  year: 2019,
  seats: 5,
  fuelType: "ديزل",
  transmission: "يدوي",
  ownerOpenId: null,
};

const ORIGIN = "https://altusplace.vercel.app";

describe("a visible listing gets a page with a body", () => {
  it("returns metadata whose body carries the listing's own facts", async () => {
    state.rows = [ROW];
    const metadata = await listingMetadata(30, ORIGIN);
    expect(metadata, "a public row produced no metadata").toBeTruthy();
    expect(metadata!.title).toContain("Dacia Logan 2019");
    const body = metadata!.bodyHtml ?? "";
    expect(body.length).toBeGreaterThan(0);
    expect(body).toContain("Dacia Logan 2019");
    expect(metadata!.notFound).toBeFalsy();
  });
});

describe("a listing nobody can see gets nothing", () => {
  it("returns null when the lookup filters the row out", async () => {
    // What the query returns for a deleted or unpublished id: no row at all.
    state.rows = [];
    expect(await listingMetadata(30, ORIGIN)).toBeNull();
  });
});

describe("the lookup itself only ever asks for public rows", () => {
  it("filters on the shared public status list", () => {
    const source = readFileSync(resolve(__dirname, "_core", "prerender.ts"), "utf8");
    const start = source.indexOf("export async function listingMetadata");
    expect(start).toBeGreaterThan(-1);
    const body = source.slice(start, source.indexOf("\n}", start));
    expect(body).toContain("inArray(listings.status, SEO_LISTING_STATUSES)");
  });
});

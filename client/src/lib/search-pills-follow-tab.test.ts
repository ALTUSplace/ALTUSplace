import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * The properties tab offered a 4x4 filter.
 *
 * The category pills were one list for both verticals, so /search?type=property
 * showed «دفع رباعي» and «سيدان» next to «شقة», «فيلا» and «استوديو»: a car
 * filter for someone looking for an apartment.
 */

const root = join(import.meta.dirname, "../../..");
const search = readFileSync(join(root, "client/src/pages/Search.tsx"), "utf8");

describe("the search category pills", () => {
  it("are a car list and a property list, not one list", () => {
    expect(search).toContain("const CAR_PILLS = [");
    expect(search).toContain("const PROPERTY_PILLS = [");
    expect(search).toContain("const categoryPills = typeFilter === 'property' ? PROPERTY_PILLS : CAR_PILLS;");
  });

  it("keeps every car filter out of the property list", () => {
    const property = search.slice(search.indexOf("const PROPERTY_PILLS"), search.indexOf("const categoryPills"));
    expect(property).not.toContain("SUV");
    expect(property).not.toContain("سيدان");
    expect(property).toContain("شقة");
    expect(property).toContain("فيلا");
    expect(property).toContain("استوديو");
  });

  it("keeps every property filter out of the car list", () => {
    const car = search.slice(search.indexOf("const CAR_PILLS"), search.indexOf("const PROPERTY_PILLS"));
    expect(car).not.toContain("شقة");
    expect(car).not.toContain("فيلا");
    expect(car).not.toContain("استوديو");
    expect(car).toContain("SUV");
    expect(car).toContain("سيدان");
  });

  it("still offers a way back to everything on both tabs", () => {
    const car = search.slice(search.indexOf("const CAR_PILLS"), search.indexOf("const PROPERTY_PILLS"));
    const property = search.slice(search.indexOf("const PROPERTY_PILLS"), search.indexOf("const categoryPills"));
    expect(car).toContain("catAll");
    expect(property).toContain("catAll");
  });
});

import { describe, expect, it } from "vitest";
import { localizedPathForSwitch } from "./localizedRoute";
import { ROUTE_PAGES } from "@shared/routes/routePages";

const SLUG = ROUTE_PAGES[0].slug;

describe("a language switch keeps the visitor on the same page", () => {
  it("moves the long-term rental page to the URL of the new language", () => {
    expect(localizedPathForSwitch("/long-term-rental", "fr")).toBe("/fr/long-term-rental");
    expect(localizedPathForSwitch("/long-term-rental", "en")).toBe("/en/long-term-rental");
    expect(localizedPathForSwitch("/fr/long-term-rental", "ar")).toBe("/long-term-rental");
    expect(localizedPathForSwitch("/fr/long-term-rental", "en")).toBe("/en/long-term-rental");
    expect(localizedPathForSwitch("/en/long-term-rental", "ar")).toBe("/long-term-rental");
  });

  it("moves a route landing page to the URL of the new language", () => {
    expect(localizedPathForSwitch(`/route/${SLUG}`, "en")).toBe(`/en/route/${SLUG}`);
    expect(localizedPathForSwitch(`/fr/route/${SLUG}`, "ar")).toBe(`/route/${SLUG}`);
  });

  it("returns null when the page is already in that language", () => {
    expect(localizedPathForSwitch("/long-term-rental", "ar")).toBeNull();
    expect(localizedPathForSwitch("/fr/long-term-rental", "fr")).toBeNull();
    expect(localizedPathForSwitch(`/en/route/${SLUG}`, "en")).toBeNull();
  });

  it("leaves pages whose URL carries no language alone", () => {
    for (const path of ["/", "/search", "/blog", "/blog/conditions-location-voiture-maroc", "/city/marrakech", "/car/22", "/profile"]) {
      expect(localizedPathForSwitch(path, "fr")).toBeNull();
    }
  });

  it("ignores query strings and trailing slashes", () => {
    expect(localizedPathForSwitch("/long-term-rental/?x=1", "en")).toBe("/en/long-term-rental");
  });

  it("does not invent a route page for an unknown slug", () => {
    expect(localizedPathForSwitch("/route/not-a-real-slug", "fr")).toBeNull();
  });
});

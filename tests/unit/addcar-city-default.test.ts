/**
 * The add-car form opens on the agency's own city.
 *
 * Measured 2026-12-24: `/add-car` opened with «مراكش» for every agency, so a
 * Casablanca agency that did not notice the field published a Casablanca car
 * with Marrakech as its city — and the city drives the listing's URL, its
 * sitemap entry and the city pages it appears on.
 *
 * The city comes from the agency's profile (`users.agencyCity`), which the
 * server already stores and already returns on the public agency page.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "../..");
const read = (path: string) => readFileSync(resolve(root, path), "utf8");

describe("add-car opens on the agency's city", () => {
  it("returns the agency's city from auth.me", () => {
    const routers = read("server/routers.ts");
    const start = routers.indexOf("me: publicProcedure");
    const block = routers.slice(start, routers.indexOf("updateProfile: protectedProcedure", start));
    expect(block).toContain("agencyCity: user.agencyCity");
  });

  it("seeds the form's city from it", () => {
    const form = read("client/src/pages/AddCar.tsx");
    expect(form).toContain("trpc.auth.me.useQuery");
    expect(form).toContain("me.data?.agencyCity");
    expect(form).toContain("if (!cityTouched && ownCity) setCity(ownCity)");
  });

  it("does not overwrite a city the agency chose on the form", () => {
    const form = read("client/src/pages/AddCar.tsx");
    expect(form).toContain("const [cityTouched, setCityTouched] = useState(false)");
    expect(form).toContain("setCityTouched(true)");
  });
});

import { describe, expect, it } from "vitest";

import { GA4_FALLBACK_MEASUREMENT_ID, isValidGa4MeasurementId, resolveGa4MeasurementId } from "./ga4";

/**
 * The bundle shipped G-6KE90DZ3W (nine characters after the prefix) and
 * analytics was silently dead. These tests pin the shape and the fallback.
 */
describe("GA4 measurement id resolution", () => {
  it("accepts a real measurement id unchanged", () => {
    expect(isValidGa4MeasurementId("G-6KE9F0DZ3W")).toBe(true);
    expect(resolveGa4MeasurementId("G-6KE9F0DZ3W")).toEqual({ id: "G-6KE9F0DZ3W", usedFallback: false });
  });

  it("falls back to the known-good id for the id that shipped by mistake", () => {
    expect(isValidGa4MeasurementId("G-6KE90DZ3W")).toBe(false);
    expect(resolveGa4MeasurementId("G-6KE90DZ3W")).toEqual({
      id: GA4_FALLBACK_MEASUREMENT_ID,
      usedFallback: true,
    });
  });

  it("falls back when the variable is missing, blank or the wrong shape", () => {
    for (const raw of [undefined, null, "", "   ", "UA-12345-1", "G-123", "G-6KE9F0DZ3WX", "G_6KE9F0DZ3W"]) {
      expect(resolveGa4MeasurementId(raw as string | undefined | null).usedFallback).toBe(true);
    }
  });

  it("normalises a lowercase id to the uppercase form GA4 uses", () => {
    expect(resolveGa4MeasurementId("g-6ke9f0dz3w").id).toBe("G-6KE9F0DZ3W");
  });
});

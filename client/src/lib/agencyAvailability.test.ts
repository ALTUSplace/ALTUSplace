import { describe, expect, it } from "vitest";
import {
  blockedDays,
  isIsoDay,
  mergeRanges,
  normalizeRange,
  parseStoredRanges,
  rangeDays,
  removeRange,
} from "./agencyAvailability";

describe("agency availability helpers", () => {
  it("reads stored ranges and drops malformed ones", () => {
    expect(parseStoredRanges(null)).toEqual([]);
    expect(parseStoredRanges("not json")).toEqual([]);
    expect(parseStoredRanges('{"start":"2026-12-20"}')).toEqual([]);
    expect(
      parseStoredRanges(
        JSON.stringify([
          { start: "2026-12-20", end: "2026-12-23" },
          { start: "2026-12-25T00:00:00.000Z", end: "2026-12-26T00:00:00.000Z" },
          { start: "2026-12-30", end: "2026-12-30" },
          { start: "2027-02-30", end: "2027-03-02" },
          null,
        ]),
      ),
    ).toEqual([
      { start: "2026-12-20", end: "2026-12-23" },
      { start: "2026-12-25", end: "2026-12-26" },
    ]);
  });

  it("rejects a range that ends before it starts", () => {
    expect(normalizeRange("2026-12-23", "2026-12-20")).toBeNull();
    expect(normalizeRange("2026-12-23", "2026-12-23")).toBeNull();
    expect(normalizeRange("20/12/2026", "2026-12-23")).toBeNull();
    expect(normalizeRange("2026-12-20", "2026-12-23")).toEqual({ start: "2026-12-20", end: "2026-12-23" });
  });

  it("folds overlapping and touching ranges into one", () => {
    expect(
      mergeRanges([
        { start: "2026-12-25", end: "2026-12-28" },
        { start: "2026-12-20", end: "2026-12-22" },
        { start: "2026-12-22", end: "2026-12-24" },
        { start: "2026-12-27", end: "2026-12-30" },
      ]),
    ).toEqual([
      { start: "2026-12-20", end: "2026-12-24" },
      { start: "2026-12-25", end: "2026-12-30" },
    ]);
  });

  it("removes only the exact range asked for", () => {
    const ranges = [
      { start: "2026-12-20", end: "2026-12-22" },
      { start: "2026-12-25", end: "2026-12-28" },
    ];
    expect(removeRange(ranges, { start: "2026-12-20", end: "2026-12-22" })).toEqual([
      { start: "2026-12-25", end: "2026-12-28" },
    ]);
  });

  it("lists blocked days with an exclusive end", () => {
    const days = blockedDays([{ start: "2026-12-20", end: "2026-12-23" }]);
    expect(Array.from(days)).toEqual(["2026-12-20", "2026-12-21", "2026-12-22"]);
    expect(rangeDays({ start: "2026-12-20", end: "2026-12-23" })).toBe(3);
    // A month boundary is the case a naive date-maths shortcut gets wrong.
    expect(Array.from(blockedDays([{ start: "2026-12-31", end: "2027-01-02" }]))).toEqual(["2026-12-31", "2027-01-01"]);
  });

  it("recognises calendar days only", () => {
    expect(isIsoDay("2026-12-20")).toBe(true);
    expect(isIsoDay("2026-02-30")).toBe(false);
    expect(isIsoDay("2026-12-20T10:00:00Z")).toBe(false);
  });
});

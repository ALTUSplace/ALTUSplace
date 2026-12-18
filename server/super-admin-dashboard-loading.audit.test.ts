import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Measured on 18 Dec: /admin/super/dashboard as SUPER_ADMIN showed 81 skeleton
 * blocks with no data, and clicking the page's own refresh issued zero network
 * calls, while `admin.super.overviewKpis` returned real numbers (200) when
 * called directly from the same session. The whole-screen `if (loading)` gate
 * meant one stuck loading flag could blank a dashboard that had data.
 */
const source = readFileSync(join(process.cwd(), "client/src/pages/SuperAdminDashboard.tsx"), "utf8");

describe("super admin dashboard loading gate", () => {
  it("does not blank the whole page on a loading flag alone", () => {
    expect(source).not.toMatch(/if \(loading\) \{\s*\n\s*return \(\s*\n\s*<div dir="rtl" className="min-h-screen bg-\[#0b1220\]/);
    expect(source).toContain("if (loading && !user) {");
  });

  it("still refuses a caller without the role", () => {
    expect(source).toContain("if (!isSuperAdmin) {");
  });
});

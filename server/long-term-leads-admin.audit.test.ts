/**
 * A long-term rental lead has to be readable by the owner.
 *
 * The form stored the lead and the notification email is refused until a
 * sending domain exists, so for a while the request was safe in a table that no
 * screen read. The super-admin page is that screen: it lists the leads and can
 * mark one handled, and it does nothing else - the visitor's words are not
 * editable and nothing is deleted.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(import.meta.dirname, "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");

describe("the super-admin leads screen", () => {
  it("reads the leads behind the super-admin guard", () => {
    const routers = read("server/routers.ts");
    expect(routers).toMatch(/longTermLeads:\s*superAdminProcedure/);
    expect(routers).toMatch(/markLongTermLeadHandled:\s*superAdminProcedure/);
  });

  it("never exposes a delete or an edit of what the visitor wrote", () => {
    const routers = read("server/routers.ts");
    expect(routers).not.toMatch(/deleteLongTermLead/);
    expect(routers).not.toMatch(/updateLongTermLead/);
    // The only mutation on a lead sets handledAt.
    const block = routers.slice(routers.indexOf("markLongTermLeadHandled: superAdminProcedure"));
    const mutation = block.slice(0, block.indexOf("financialOverview: superAdminProcedure"));
    expect(mutation).toContain("handledAt");
    expect(mutation).not.toContain("city:");
    expect(mutation).not.toContain("email:");
  });

  it("is routed behind the superadmin area", () => {
    const app = read("client/src/App.tsx");
    const at = app.indexOf('path="/admin/leads"');
    expect(at).toBeGreaterThan(-1);
    const route = app.slice(at, at + 240);
    expect(route).toContain('area="superadmin"');
  });

  it("the column it writes is added additively", () => {
    const migration = read("drizzle/0030_long_term_rental_leads_handled.sql");
    expect(migration).toContain("ADD COLUMN IF NOT EXISTS handled_at");
    expect(migration.toUpperCase()).not.toContain("DROP");
    expect(read("drizzle/schema.ts")).toContain('handledAt: timestamp("handled_at"');
  });
});

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");
const read = (relativePath: string) => readFileSync(resolve(root, relativePath), "utf8");

/**
 * Storage unification (2026-12-16): media moves into the database project, and
 * the whole switch is two environment variables read by one module. These
 * assertions keep it that way: a project URL hardcoded in the module would make
 * the switch a code change, and a key pasted into the migration script would
 * leak it into git history.
 */
describe("storage unification contracts", () => {
  it("resolves the bucket from the environment, not from a literal project", () => {
    const storage = read("server/storage.ts");
    expect(storage).toContain("const projectUrl = ENV.supabaseUrl;");
    expect(storage).toContain("const serviceRoleKey = ENV.supabaseServiceRoleKey;");
    expect(storage).toContain('export const STORAGE_BUCKET = "altusplace";');
    // no project URL, and no key, baked into the module
    expect(storage).not.toMatch(/https:\/\/[a-z]{20}\.supabase\.co/);
    expect(storage).not.toMatch(/sb_secret_|eyJhbGciOi/);
  });

  it("keeps both variables server-side, and the client free of them", () => {
    const env = read("server/_core/env.ts");
    expect(env).toContain("supabaseUrl: process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL ?? \"\",");
    expect(env).toContain('supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",');
    // the browser never talks to Supabase directly: no client file imports it
    const clientFiles = ["client/src/main.tsx", "client/src/lib/TrpcUnbatchedProvider.tsx"];
    for (const file of clientFiles) {
      expect(read(file)).not.toContain("@supabase/");
    }
  });

  it("never lets a key into the migration script", () => {
    const script = read("scripts/migrate-storage.mjs");
    expect(script).not.toMatch(/sb_secret_/);
    expect(script).not.toMatch(/eyJhbGciOi/);
    expect(script).toContain("process.env.OLD_SERVICE_ROLE_KEY");
    expect(script).toContain("process.env.NEW_SERVICE_ROLE_KEY");
    // the copy is only ever additive
    expect(script).not.toMatch(/\.remove\(/);
  });

  it("documents that the switch is an environment change and the rollback is one line", () => {
    const doc = read("docs/storage-unification.md");
    expect(doc).toContain("SUPABASE_URL=https://nquqlqlkycpeutxyehly.supabase.co");
    expect(doc).toContain("Rollback is the same two variables pointing back at");
  });
});

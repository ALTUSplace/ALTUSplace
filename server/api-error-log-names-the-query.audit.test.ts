import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * "[API Query Error] TRPCClientError: Unable to transform response from server"
 * named nothing. Finding which call failed meant replaying every request on the
 * page by hand. The log now carries the procedure path and the query hash.
 */
const main = readFileSync(resolve(__dirname, "..", "client/src/main.tsx"), "utf8");

describe("a failed query names itself in the console", () => {
  it("logs the procedure path and the query hash", () => {
    expect(main).toContain("describeQueryError(error, event.query.queryHash)");
    expect(main).toContain("error.data as { path?: string }");
    expect(main).not.toContain('console.error("[API Query Error]", error);');
  });

  it("still logs the error object itself", () => {
    expect(main).toContain('console.error("[API Query Error]", describeQueryError(error, event.query.queryHash), error);');
  });
});

import { readFileSync } from "node:fs";
import { TRPCError, type TRPC_ERROR_CODE_NUMBER } from "@trpc/server";
import { describe, expect, it, vi } from "vitest";
import { logger } from "./logger";
import { INTERNAL_ERROR_MESSAGE, trpcErrorFormatter } from "./trpc";

const internalOpts = (
  shapeMessage: string,
  error: TRPCError
): Parameters<typeof trpcErrorFormatter>[0] => ({
  shape: {
    message: shapeMessage,
    code: -32603,
    data: {
      code: "INTERNAL_SERVER_ERROR",
      httpStatus: 500,
      path: "listings.list",
      stack: "secret stack trace",
    },
  },
  error,
  type: "query",
  path: "listings.list",
  input: undefined,
  ctx: undefined,
});

describe("trpcErrorFormatter", () => {
  it("masks unexpected errors and logs the full cause chain server-side", () => {
    const spy = vi.spyOn(logger, "error").mockImplementation(() => {});
    try {
      // Shape of a real Drizzle failure: wrapper message carries the SQL,
      // the PostgresError cause carries the SQLSTATE (42703 = undefined column).
      const cause = new Error('column "listing_id" does not exist') as Error & {
        code: string;
      };
      cause.name = "PostgresError";
      cause.code = "42703";
      const drizzleError = new Error(
        'Failed query: select "listing_id" from "bookings" params: Confirmed',
        { cause }
      );
      const error = new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        cause: drizzleError,
      });

      const out = trpcErrorFormatter(internalOpts(drizzleError.message, error));

      expect(out.message).toBe(INTERNAL_ERROR_MESSAGE);
 // The wording main already ships stays Arabic; only the masking changed.
 expect(INTERNAL_ERROR_MESSAGE).toBe("حدث خطأ غير متوقع. حاول مرة أخرى بعد قليل.");
      expect(JSON.stringify(out)).not.toContain("Failed query");
      expect(JSON.stringify(out)).not.toContain("listing_id");
      expect(JSON.stringify(out)).not.toContain("secret stack");
      expect(out.data.stack).toBeUndefined();

      expect(spy).toHaveBeenCalledTimes(1);
      // Chain: TRPCError -> Drizzle wrapper ("Failed query...") -> PostgresError (42703).
      const meta = spy.mock.calls[0]?.[1] as
        | {
            error: {
              cause: {
                message: string;
                cause: { code: string; message: string };
              };
            };
          }
        | undefined;
      expect(meta?.error.cause.message).toContain("Failed query");
      expect(meta?.error.cause.cause.code).toBe("42703");
      expect(meta?.error.cause.cause.message).toContain("listing_id");
    } finally {
      spy.mockRestore();
    }
  });

  it("preserves deliberate client-facing errors unchanged", () => {
    // The formatter passes a deliberate, already-shaped client error through
    // untouched; `code` is the numeric TRPC code, which the literal above cannot
    // narrow to on its own.
    const shape = {
      message: "هذه العملية مخصصة للملاك.",
      code: -32503 as TRPC_ERROR_CODE_NUMBER,
      data: {
        code: "FORBIDDEN" as const,
        httpStatus: 403,
        path: "agency.settings",
      },
    };
    const error = new TRPCError({
      code: "FORBIDDEN",
      message: shape.message,
    });
    const out = trpcErrorFormatter({
      shape,
      error,
      type: "query",
      path: "agency.settings",
      input: undefined,
      ctx: undefined,
    });
    expect(out).toEqual(shape);
  });

  it("is wired as the formatter for the shared tRPC instance", () => {
    const trpc = readFileSync(new URL("./trpc.ts", import.meta.url), "utf8");
    expect(trpc).toContain("errorFormatter: trpcErrorFormatter");
  });
});

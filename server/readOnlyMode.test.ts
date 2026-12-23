import { describe, expect, it, vi } from "vitest";

/**
 * Browse-only mode (READ_ONLY_MODE=true).
 *
 * While the legal gates are open the site can be shown to people with nothing
 * collected. The guard sits on the base procedure, so it covers every mutation
 * the app mounts - including the listing view event, because "nothing is
 * written" has to mean nothing. Queries must keep working: every page still
 * renders, which is the whole point of showing the site.
 */
vi.mock("./_core/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./_core/env")>();
  return { ...actual, ENV: { ...actual.ENV, readOnlyMode: true } };
});

const { appRouter } = await import("./routers");
const { READ_ONLY_MESSAGE } = await import("./_core/trpc");

const anon = { user: null, req: { headers: {}, socket: {} } } as never;

describe("read-only mode refuses every write", () => {
  it("refuses the listing view event, so not even analytics rows are written", async () => {
    const caller = appRouter.createCaller(anon);
    await expect(
      caller.listings.trackEvent({ listingId: 1, eventType: "view" }),
    ).rejects.toMatchObject({ code: "FORBIDDEN", message: READ_ONLY_MESSAGE });
  });

  it("refuses a public lead request", async () => {
    const caller = appRouter.createCaller(anon);
    await expect(
      caller.requestListing.create({
        name: "Test Person",
        phone: "+212600000000",
        city: "Casablanca",
        carModel: "Dacia Duster",
      } as never),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("refuses a write from a signed-in user", async () => {
    // The guard used to sit on publicProcedure only, and protectedProcedure is
    // its own base - so a session could still write with the flag on.
    const caller = appRouter.createCaller({
      user: { id: 1, openId: "test-user", role: "admin", name: "Test", email: null },
      req: { headers: {}, socket: {} },
    } as never);
    await expect(caller.notifications.markAllRead()).rejects.toMatchObject({
      code: "FORBIDDEN",
      message: READ_ONLY_MESSAGE,
    });
  });

  it("still answers queries", async () => {
    const caller = appRouter.createCaller(anon);
    const status = await caller.auth.readOnlyStatus();
    expect(status).toEqual({ readOnly: true });
  });
});

describe("the switch itself", () => {
  it("is off unless READ_ONLY_MODE is exactly true", async () => {
    const { readOnlyModeFromEnv } = await import("./_core/env");
    expect(readOnlyModeFromEnv(undefined)).toBe(false);
    expect(readOnlyModeFromEnv("")).toBe(false);
    expect(readOnlyModeFromEnv("1")).toBe(false);
    expect(readOnlyModeFromEnv("false")).toBe(false);
    expect(readOnlyModeFromEnv("true")).toBe(true);
    expect(readOnlyModeFromEnv(" TRUE ")).toBe(true);
  });
});

import { describe, expect, it, vi, afterEach } from "vitest";

/**
 * The 404 must look like the site.
 *
 * A visitor who mistypes a URL used to get three unstyled lines in Arabic: the
 * 404 handler fetches `/index.html` to serve the real app shell, that request
 * re-entered the middleware, was classified as an undeclared path, and called
 * the 404 handler again. Vercel cut the recursion off, the fetch failed, and the
 * bare fallback document was served.
 *
 * Measured on the live site on 2026-12-23: `GET /this-page-does-not-exist` with
 * a browser user agent returned `<h1>404</h1>` and no header, footer or styles.
 */
const SHELL = "<!doctype html><html><head><title>ALTUSplace</title></head><body><div id=\"root\"></div><script type=\"module\" src=\"/assets/index-x.js\"></script></body></html>";

afterEach(() => vi.restoreAllMocks());

async function loadMiddleware() {
  const mod = await import("../middleware");
  return mod.default as (request: Request) => Promise<Response | undefined>;
}

describe("the 404 serves the app shell", () => {
  it("passes the internal shell fetch through instead of answering it with a 404", async () => {
    const middleware = await loadMiddleware();
    const response = await middleware(
      new Request("https://altusplace.test/index.html", {
        headers: { "user-agent": "ALTUSplace-NotFoundShell" },
      }),
    );
    expect(response).toBeUndefined();
  });

  it("answers an undeclared path with the shell and a real 404", async () => {
    const fetchMock = vi.fn(async () => new Response(SHELL, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const middleware = await loadMiddleware();
    const response = await middleware(
      new Request("https://altusplace.test/this-page-does-not-exist", {
        headers: { "user-agent": "Mozilla/5.0 (Macintosh) AppleWebKit/537.36 Safari/537.36" },
      }),
    );
    expect(response?.status).toBe(404);
    expect(response?.headers.get("x-robots-tag")).toBe("noindex");
    const body = await response!.text();
    // The chrome, not the bare document: the shell's own script tag is there.
    expect(body).toContain('<div id="root"></div>');
    expect(body).not.toContain("<h1>404</h1>");
  });

  it("falls back to the bare document only when the shell cannot be fetched", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("edge fetch failed"); }));
    const middleware = await loadMiddleware();
    const response = await middleware(
      new Request("https://altusplace.test/this-page-does-not-exist", {
        headers: { "user-agent": "Mozilla/5.0 (Macintosh) AppleWebKit/537.36 Safari/537.36" },
      }),
    );
    expect(response?.status).toBe(404);
    expect(await response!.text()).toContain("<h1>404</h1>");
  });
});

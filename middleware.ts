/**
 * Vercel Edge Middleware: prerender proxy for crawlers and hard 404s for
 * undeclared SPA URLs.
 *
 * The app is a client-rendered SPA served from a static `index.html`. When a
 * known bot requests a page we rewrite the request to `/api/prerender`, which
 * returns the SPA shell enriched with route-specific title/description/OG,
 * canonical and JSON-LD. Real users get the shell (known routes) or a real 404
 * (undeclared paths — previously a soft-200 that Google flagged as a soft-404).
 *
 * `middleware.ts` runs on Vercel only (Routing Middleware, Node.js runtime via
 * the `proxy` entrypoint; standard Web Platform APIs only — no external
 * runtime helpers); it is intentionally outside tsconfig.json's include.
 */
import { classifySpaPath } from "./shared/routes/spaPaths.js";

const BOT_USER_AGENT =
  /bot|crawler|spider|crawling|facebookexternalhit|facebot|slackbot|twitterbot|whatsapp|telegrambot|linkedinbot|pinterest|googlebot|bingbot|yandex|duckduckbot|baiduspider|applebot|discordbot|embedly|redditbot|skypeuripreview/i;

export const config = {
  // `storage` is excluded too: `/storage/(.*)` rewrites to `/api/index` and
  // extensionless storage keys must never be classified as unknown SPA paths.
  //
  // The matcher used to skip every path containing a dot (`.*\..*`), which sent
  // unknown addresses like `/indexnow.txt` and `/.well-known/indexnow` to
  // vercel.json's `"/(.*)"` rewrite and answered them with the app shell and a
  // 200. Google reads that as a soft 404 on every typo. Only real files are
  // skipped now, by extension plus the four root files the site publishes.
  matcher:
    "/((?!api|storage|assets|_next/static|_next/image|favicon.ico|robots.txt|manifest.json|google[0-9a-f]+\\.html|[a-f0-9]{32}\\.txt|.*\\.(?:js|mjs|css|map|png|jpe?g|webp|avif|gif|svg|ico|woff2?|ttf|eot|xml|webmanifest|pdf)$).*)",
};

// Bare, dependency-free 404 document. No inline styles/scripts: the edge
// `/(.*)` CSP in vercel.json still applies to this response. Used only as the
// fallback when the app shell cannot be fetched (see notFoundResponse).
const NOT_FOUND_HTML = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<meta name="robots" content="noindex, follow"/>
<title>الصفحة غير موجودة | ALTUSplace</title>
</head>
<body>
<h1>404</h1>
<p>الصفحة غير موجودة.</p>
<p>Page introuvable.</p>
<p><a href="/">الرئيسية</a> · <a href="/search">البحث</a></p>
</body>
</html>`;

const NOT_FOUND_HEADERS: Record<string, string> = {
  "content-type": "text/html; charset=utf-8",
  "cache-control": "public, max-age=60, s-maxage=300",
  "x-robots-tag": "noindex",
};

/**
 * 404 that still looks like the site.
 *
 * The status stays a real 404 (the reason the bare document existed was to stop
 * Google flagging a soft-404), but the body is the app shell, so the router
 * renders `pages/NotFound` — Arabic copy, search box, links to cars, properties
 * and home — inside the normal header/footer instead of three lines of
 * unstyled HTML. The bare document remains the fallback if the shell fetch
 * fails, so a 404 never turns into a 500.
 */
async function notFoundResponse(origin: string): Promise<Response> {
  try {
    // The shell fetch carries SHELL_FETCH_USER_AGENT, so it does not re-enter
    // the 404 path above and loop.
    const shell = await fetch(new URL("/index.html", origin), {
      headers: { "user-agent": SHELL_FETCH_USER_AGENT },
    });
    if (shell.ok) {
      return new Response(await shell.text(), { status: 404, headers: NOT_FOUND_HEADERS });
    }
  } catch {
    // fall through to the bare document
  }
  return new Response(NOT_FOUND_HTML, { status: 404, headers: NOT_FOUND_HEADERS });
}

/**
 * The UA the 404 handler uses to fetch the shell for itself.
 *
 * That fetch has to leave this middleware alone. `/index.html` is not in the
 * matcher's file-extension list, so the request comes back through here, is
 * classified as an undeclared path, and calls `notFoundResponse` again — a
 * recursion Vercel cuts off, which made the fetch fail and every 404 fall back
 * to the bare document. Measured on 2026-12-23: `/this-page-does-not-exist`
 * returned three unstyled lines in Arabic.
 */
const SHELL_FETCH_USER_AGENT = "ALTUSplace-NotFoundShell";

export default async function middleware(request: Request): Promise<Response | undefined> {
  const userAgent = request.headers.get("user-agent") || "";

  // The internal shell fetch passes straight through to the static file.
  if (userAgent === SHELL_FETCH_USER_AGENT) return undefined;
  const isBot = BOT_USER_AGENT.test(userAgent);

  const url = new URL(request.url);

  if (!isBot) {
    // Real users: let known SPA routes fall through to the catch-all rewrite.
    // Undeclared paths keep a hard 404 status but render the app's own
    // not-found page, so the visitor is not dropped on a bare document.
    if (classifySpaPath(url.pathname) === "known") return undefined;
    return notFoundResponse(url.origin);
  }

  const prerenderUrl = new URL("/api/prerender", url.origin);
  prerenderUrl.searchParams.set("path", url.pathname);
  // The query string carries the category for `/search?type=car|property`.
  // Dropping it made the prerenderer answer every typed view with the same
  // combined title and canonical, so the two categories competed with each
  // other and with the property hub.
  if (url.search) prerenderUrl.searchParams.set("query", url.search);

  const response = await fetch(prerenderUrl, {
    headers: { "x-prerender": "1", "user-agent": "ALTUSplace-Prerender" },
  });

  // 4xx (including 404 for missing listings/undeclared paths) must be
  // forwarded so crawlers see the real status. Only degrade to the SPA shell
  // when the prerenderer itself is failing (5xx).
  //
  // The degrade is logged, and that log line is the whole point. On 18-19 Dec
  // the prerenderer answered 502 for every path because its template fetch hit a
  // rewrite loop, and this branch turned that into a normal-looking shell with no
  // signal anywhere - a whole day of body patches looked like they had not
  // shipped. A failing prerenderer must be loud even when the visitor still gets
  // a page.
  if (response.status >= 500) {
    console.error(
      `[prerender] ${response.status} for ${url.pathname} - serving the SPA shell instead. ` +
        `The prerenderer is failing; crawlers get no body until it is fixed.`,
    );
    return undefined;
  }

  // The prerenderer answers under /api/*, and `vercel.json` marks /api/* noindex.
  // Forwarding that header here made every page on the site noindex to a crawler
  // while the body said `index, follow` — and the most restrictive rule wins, so
  // nothing was indexable. The body meta is the accurate signal: it is
  // conditional on whether the page has copy and stock. Only a 404 keeps a
  // header, because that status is about the URL, not the content.
  const robots = response.status === 404 ? "noindex" : "";

  return new Response(response.body, {
    status: response.status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": response.headers.get("cache-control") || "public, max-age=60, s-maxage=60, stale-while-revalidate=300",
      "x-prerender": "1",
      ...(robots ? { "x-robots-tag": robots } : {}),
    },
  });
}
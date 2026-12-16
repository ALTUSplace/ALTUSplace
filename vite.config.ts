// removed jsxLocPlugin
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import path from "node:path";
import { defineConfig, type Plugin, type ViteDevServer } from "vite";
import { vitePluginManusRuntime } from "vite-plugin-manus-runtime";

// =============================================================================
// Manus Debug Collector - Vite Plugin
// Writes browser logs directly to files, trimmed when exceeding size limit
// =============================================================================

const PROJECT_ROOT = import.meta.dirname;
const LOG_DIR = path.join(PROJECT_ROOT, ".manus-logs");
const MAX_LOG_SIZE_BYTES = 1 * 1024 * 1024; // 1MB per log file
const TRIM_TARGET_BYTES = Math.floor(MAX_LOG_SIZE_BYTES * 0.6); // Trim to 60% to avoid constant re-trimming

type LogSource = "browserConsole" | "networkRequests" | "sessionReplay";

function ensureLogDir() {
  if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
  }
}

function trimLogFile(logPath: string, maxSize: number) {
  try {
    if (!fs.existsSync(logPath) || fs.statSync(logPath).size <= maxSize) {
      return;
    }

    const lines = fs.readFileSync(logPath, "utf-8").split("\n");
    const keptLines: string[] = [];
    let keptBytes = 0;

    // Keep newest lines (from end) that fit within 60% of maxSize
    const targetSize = TRIM_TARGET_BYTES;
    for (let i = lines.length - 1; i >= 0; i--) {
      const lineBytes = Buffer.byteLength(`${lines[i]}\n`, "utf-8");
      if (keptBytes + lineBytes > targetSize) break;
      keptLines.unshift(lines[i]);
      keptBytes += lineBytes;
    }

    fs.writeFileSync(logPath, keptLines.join("\n"), "utf-8");
  } catch {
    /* ignore trim errors */
  }
}

function writeToLogFile(source: LogSource, entries: unknown[]) {
  if (entries.length === 0) return;

  ensureLogDir();
  const logPath = path.join(LOG_DIR, `${source}.log`);

  // Format entries with timestamps
  const lines = entries.map((entry) => {
    const ts = new Date().toISOString();
    return `[${ts}] ${JSON.stringify(entry)}`;
  });

  // Append to log file
  fs.appendFileSync(logPath, `${lines.join("\n")}\n`, "utf-8");

  // Trim if exceeds max size
  trimLogFile(logPath, MAX_LOG_SIZE_BYTES);
}

/**
 * Vite plugin to collect browser debug logs
 * - POST /__manus__/logs: Browser sends logs, written directly to files
 * - Files: browserConsole.log, networkRequests.log, sessionReplay.log
 * - Auto-trimmed when exceeding 1MB (keeps newest entries)
 */
function vitePluginManusDebugCollector(): Plugin {
  return {
    name: "manus-debug-collector",

    transformIndexHtml(html) {
      if (process.env.NODE_ENV === "production") {
        return html;
      }
      return {
        html,
        tags: [
          {
            tag: "script",
            attrs: {
              src: "/__manus__/debug-collector.js",
              defer: true,
            },
            injectTo: "head",
          },
        ],
      };
    },

    configureServer(server: ViteDevServer) {
      // POST /__manus__/logs: Browser sends logs (written directly to files)
      server.middlewares.use("/__manus__/logs", (req, res, next) => {
        if (req.method !== "POST") {
          return next();
        }

        const handlePayload = (payload: any) => {
          // Write logs directly to files
          if (payload.consoleLogs?.length > 0) {
            writeToLogFile("browserConsole", payload.consoleLogs);
          }
          if (payload.networkRequests?.length > 0) {
            writeToLogFile("networkRequests", payload.networkRequests);
          }
          if (payload.sessionEvents?.length > 0) {
            writeToLogFile("sessionReplay", payload.sessionEvents);
          }

          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ success: true }));
        };

        const reqBody = (req as { body?: unknown }).body;
        if (reqBody && typeof reqBody === "object") {
          try {
            handlePayload(reqBody);
          } catch (e) {
            res.writeHead(400, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: false, error: String(e) }));
          }
          return;
        }

        let body = "";
        req.on("data", (chunk) => {
          body += chunk.toString();
        });

        req.on("end", () => {
          try {
            const payload = JSON.parse(body);
            handlePayload(payload);
          } catch (e) {
            res.writeHead(400, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: false, error: String(e) }));
          }
        });
      });
    },
  };
}

const plugins = [
  react(),
  tailwindcss(),
  // Manus debug runtime: a dev-only preview/debug overlay (inline React error
  // catcher, console error/telemetry reporting for the Manus host, screenshot and
  // direct-edit helpers) that used to inflate production index.html by ~108 kB
  // gzip. Excluded from builds; still active in the dev server.
  { ...vitePluginManusRuntime(), apply: "serve" } as Plugin,
  vitePluginManusDebugCollector(),
];

// A mistyped VITE_GA4_MEASUREMENT_ID shipped a dead analytics tag once already
// (G-6KE90DZ3W instead of G-6KE9F0DZ3W). The runtime falls back to the known-good
// id, and this warning makes the fallback visible in the build log.
function warnOnInvalidGa4MeasurementId() {
  const raw = process.env.VITE_GA4_MEASUREMENT_ID ?? "";
  if (!/^G-[A-Za-z0-9]{10}$/.test(raw.trim())) {
    console.warn(
      `[ga4] VITE_GA4_MEASUREMENT_ID ${raw ? `"${raw}" is not a valid measurement id` : "is not set"}; ` +
        "falling back to G-6KE9F0DZ3W.",
    );
  }
}

export default defineConfig({
  plugins: (warnOnInvalidGa4MeasurementId(), plugins),
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "client", "src"),
      "@shared": path.resolve(import.meta.dirname, "shared"),
      "@assets": path.resolve(import.meta.dirname, "attached_assets"),
    },
  },
  envDir: path.resolve(import.meta.dirname),
  root: path.resolve(import.meta.dirname, "client"),
  publicDir: path.resolve(import.meta.dirname, "client", "public"),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return;

          // pnpm encodes package names in the first node_modules segment
          // (for example @radix-ui+react-dialog), while the resolved package
          // path appears after the final node_modules segment. Always classify
          // the actual package path so scoped dependencies do not fall into the
          // catch-all vendor chunk.
          const normalized = id.replaceAll("\\\\", "/");
          const marker = "/node_modules/";
          const packagePath = normalized.slice(normalized.lastIndexOf(marker) + marker.length);
          const packageName = packagePath.startsWith("@")
            ? packagePath.split("/").slice(0, 2).join("/")
            : packagePath.split("/")[0];

          if (packageName === "react-dom") return "react-dom-vendor";
          if (packageName === "react" || packageName === "scheduler") return "react-vendor";
          if (packageName.startsWith("@trpc/") || packageName.startsWith("@tanstack/")) return "data-vendor";
          if (packageName.startsWith("@radix-ui/")) return "ui-vendor";
          if (packageName === "recharts") return "charts-vendor";
          if (packageName === "jspdf") return "pdf-vendor";
          if (packageName === "framer-motion") return "motion-vendor";
          if (packageName === "streamdown") return "content-vendor";
          if (packageName === "lucide-react") return "icons-vendor";
          // `zod` is intentionally NOT listed here. It is reachable only from
          // lazily-loaded chunks (lib/whatsapp.ts, PartnerApply), but grouping it
          // with the eagerly-needed `cn()` helpers forced the whole 83 kB
          // validator into the initial load. Left out, it falls through to its
          // own `pkg-zod` chunk and loads on first use.
          if (["date-fns", "superjson", "clsx", "tailwind-merge", "class-variance-authority"].includes(packageName)) return "utils-vendor";
          if (["@hookform/resolvers", "react-hook-form"].includes(packageName)) return "forms-vendor";
          if (["cmdk", "embla-carousel-react", "input-otp", "react-resizable-panels", "vaul"].includes(packageName)) return "interactive-vendor";
          if (["wouter", "sonner"].includes(packageName)) return "navigation-vendor";
          if (["use-callback-ref", "use-sidecar", "react-remove-scroll", "react-style-singleton", "react-remove-scroll-bar", "aria-hidden", "get-nonce", "detect-node-es", "is-what", "copy-anything"].includes(packageName) || packageName.startsWith("@floating-ui/")) return "ui-vendor";
          if (["@babel/runtime", "tslib", "use-sync-external-store"].includes(packageName)) return "shared-vendor";

          // No shared catch-all vendor blob: every remaining package gets its own
          // chunk. A single unclassified dependency in the entry graph used to drag
          // every other unclassified package (mapbox-gl, …) into the initial load.
          return `pkg-${packageName.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
        },
        onlyExplicitManualChunks: true,
      },
    },
  },
  server: {
    host: true,
    allowedHosts: [
      ".manuspre.computer",
      ".manus.computer",
      ".manus-asia.computer",
      ".manuscomputer.ai",
      ".manusvm.computer",
      "localhost",
      "127.0.0.1",
    ],
    fs: {
      strict: true,
      deny: ["**/.*"],
    },
  },
});

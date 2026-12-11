import "dotenv/config";
import "./loadDevEnv";
import { createServer } from "http";
import net from "net";
import { createApp } from "./app";
import { serveStatic, setupVite } from "./vite";
import { ensureDemoData } from "../demoSeed";
import { logger } from "./logger";

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 3000): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

async function startServer() {
  const app = createApp();
  const server = createServer(app);

  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  // Seed the demo catalog once when the database is empty so the marketplace
  // and bookings work end-to-end out of the box. Non-fatal when unavailable.
  // Production default is OFF: only seed when DEMO_SEED=1 is explicitly set.
  // Non-production keeps the existing default (seed unless DEMO_SEED=0).
  const shouldSeedDemoData =
    process.env.NODE_ENV === "production"
      ? process.env.DEMO_SEED === "1"
      : process.env.DEMO_SEED !== "0";
  if (shouldSeedDemoData) {
    await ensureDemoData();
  } else {
    logger.info("Demo seed skipped (DEMO_SEED disabled for this environment)");
  }

  const preferredPort = parseInt(process.env.PORT || "3000");
  const port = await findAvailablePort(preferredPort);

  if (port !== preferredPort) {
    logger.info(`Port ${preferredPort} is busy, using port ${port} instead`);
  }

  server.listen(port, () => {
    logger.info(`Server running on http://localhost:${port}/`);
  });
}

startServer().catch(error => {
  logger.error("Server startup failed", { error: error instanceof Error ? error.message : String(error) });
});
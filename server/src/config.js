import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const projectRoot = path.resolve(serverRoot, "..");

// npm workspaces execute this package with `server/` as the current directory.
// Load both supported locations explicitly so the project-level .env is never
// skipped. Existing process variables (for CI/E2E) continue to take priority.
dotenv.config({ path: path.join(serverRoot, ".env"), quiet: true });
dotenv.config({ path: path.join(projectRoot, ".env"), quiet: true });

const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";
const localClientUrls = [
  clientUrl,
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:4173",
  "http://127.0.0.1:4173"
];

export const config = {
  port: Number(process.env.PORT || 5000),
  clientUrl,
  clientOrigins: process.env.NODE_ENV === "production" ? [clientUrl] : [...new Set(localClientUrls)],
  jwtSecret: process.env.JWT_SECRET || "eventsphere-local-development-secret",
  mongoUri: process.env.MONGO_URI || "mongodb://localhost:27017/eventsphere",
  useMemoryDb: process.env.USE_MEMORY_DB === "true" || !process.env.MONGO_URI,
  seedData: process.env.SEED_DATA !== "false"
};

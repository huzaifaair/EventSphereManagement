import express from "express";
import compression from "compression";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { rateLimit } from "express-rate-limit";
import { config } from "./config.js";
import { authRouter } from "./routes/auth.routes.js";
import { eventRouter } from "./routes/event.routes.js";
import { managementRouter } from "./routes/management.routes.js";
import { engagementRouter } from "./routes/engagement.routes.js";

export function createApp({ store, io = null }) {
  const app = express();
  app.set("store", store);
  app.set("io", io);
  app.disable("x-powered-by");
  app.use(helmet());
  app.use(cors({ origin: config.clientOrigins, credentials: true }));
  app.use(compression());
  app.use(express.json({ limit: "1mb" }));
  if (process.env.NODE_ENV !== "test") app.use(morgan("dev"));
  app.use("/api/auth", rateLimit({ windowMs: 15 * 60 * 1000, limit: 100, standardHeaders: "draft-8" }), authRouter);
  app.use("/api/events", eventRouter);
  app.use("/api", managementRouter);
  app.use("/api", engagementRouter);
  app.get("/api/health", (req, res) => res.json({ status: "ok", database: store.kind, timestamp: new Date().toISOString() }));
  const apiInfo = {
    name: "EventSphere API",
    status: "running",
    health: "/api/health",
    documentation: "/api"
  };
  app.get("/", (req, res) => res.json(apiInfo));
  app.get("/api", (req, res) => res.json({
    ...apiInfo,
    routes: {
      authentication: "/api/auth/login | /api/auth/register",
      expos: "/api/events",
      health: "/api/health"
    }
  }));
  app.use((req, res) => res.status(404).json({ message: "Route not found" }));
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    console.error(error);
    return res.status(error.status || 500).json({ message: error.message || "Unexpected server error" });
  });
  return app;
}

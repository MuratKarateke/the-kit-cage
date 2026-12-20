import express from "express";
import type { ErrorRequestHandler } from "express";
import helmet from "helmet";

import { testDatabaseConnection } from "./config/database";
import { sessionMiddleware } from "./config/session";
import { csrfProtection } from "./middlewares/csrf";

import authRoutes from "./routes/auth.routes";
import loansRoutes from "./routes/loans.routes";
import reportsRoutes from "./routes/reports.routes";

import itemsRoutes from "./routes/items.routes";
import { categoriesRoutes, locationsRoutes } from "./routes/catalog.routes";
import reservationsRoutes from "./routes/reservations.routes";
import { ApiError } from "./services/rules";

import { loanWrites, followUps } from "./routes/operations.routes";
import waitlistRoutes from "./routes/waitlist.routes";
import usersRoutes from "./routes/users.routes";
const app = express();

app.disable("x-powered-by");

if (process.env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

app.use(helmet());
app.use(express.json({ limit: "100kb" }));

app.get("/api", (_req, res) => {
  res.json({
    name: "The Kit Cage API",
    version: "1.0.0",
    status: "running",
  });
});

app.get("/api/health", async (_req, res) => {
  try {
    await testDatabaseConnection();

    res.json({
      status: "ok",
      backend: "connected",
      database: "connected",
    });
  } catch (error) {
    console.error("Health check failed:", error);

    res.status(503).json({
      status: "error",
      backend: "connected",
      database: "disconnected",
    });
  }
});

app.use("/api", csrfProtection);
app.use("/api", sessionMiddleware);

app.use("/api", (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

app.use("/api/auth", authRoutes);
app.use("/api/loans", loanWrites);
app.use("/api/loans", loansRoutes);
app.use("/api/follow-ups", followUps);
app.use("/api/waitlist", waitlistRoutes);
app.use("/api/users", usersRoutes);
app.use("/api/reports", reportsRoutes);
app.use("/api/items", itemsRoutes);
app.use("/api/categories", categoriesRoutes);
app.use("/api/locations", locationsRoutes);
app.use("/api/reservations", reservationsRoutes);

app.use((_req, res) => {
  res.status(404).json({
    error: "NOT_FOUND",
  });
});

const errorHandler: ErrorRequestHandler = (
  error, _req, res, next
) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error?.type === "entity.parse.failed") {
    res.status(400).json({
      error: "INVALID_JSON",
    });
    return;
  }

  if (error?.type === "entity.too.large") {
    res.status(413).json({
      error: "PAYLOAD_TOO_LARGE",
    });
    return;
  }

  if (error instanceof ApiError) {
    res.status(error.status).json({error:error.code,message:error.message,conflict:error.details});
    return;
  }
  if (error?.code === "23P01" || error?.code === "23505" || error?.code === "23503" || error?.code === "23514") {
    res.status(error.code === "23514" ? 400 : 409).json({
      error: error.code === "23P01" ? "RESERVATION_CONFLICT" : "DATA_CONFLICT",
      message: "This operation violates a database rule or conflicts with another record."
    });
    return;
  }
  console.error(error);

  res.status(500).json({
    error: "INTERNAL_SERVER_ERROR",
    message: "An unexpected error occurred.",
  });
};

app.use(errorHandler);

export default app;

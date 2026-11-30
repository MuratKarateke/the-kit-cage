import express from "express";
import helmet from "helmet";
import { testDatabaseConnection } from "./config/database";

const app = express();

app.disable("x-powered-by");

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

    res.status(200).json({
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

export default app;

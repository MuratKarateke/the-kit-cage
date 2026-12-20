import type { RequestHandler } from "express";

export const csrfProtection: RequestHandler = (
  req, res, next
) => {
  const safeMethods = ["GET", "HEAD", "OPTIONS"];

  if (safeMethods.includes(req.method)) {
    next();
    return;
  }

  const allowedOrigin = process.env.APP_ORIGIN || process.env.RENDER_EXTERNAL_URL;

  if (
    !allowedOrigin ||
    req.get("origin") !== allowedOrigin ||
    req.get("x-kit-cage-request") !== "1"
  ) {
    res.status(403).json({
      error: "CSRF_REJECTED",
      message: "Invalid request origin or header.",
    });
    return;
  }

  next();
};

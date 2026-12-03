import type { RequestHandler } from "express";
import { pool } from "../config/database";
import type { AuthUser, Role } from "../types/auth";

export const requireAuth: RequestHandler = async (
  req, res, next
) => {
  try {
    const userId = req.session.userId;

    if (!userId) {
      res.status(401).json({
        error: "AUTH_REQUIRED",
        message: "Please sign in.",
      });
      return;
    }

    const result = await pool.query<AuthUser>(
      `SELECT id, username, full_name, role
       FROM app_user
       WHERE id = $1 AND active = TRUE`,
      [userId]
    );

    const user = result.rows[0];

    if (!user) {
      res.status(401).json({
        error: "INVALID_SESSION",
      });
      return;
    }

    res.locals.user = user;
    next();

  } catch (error) {
    next(error);
  }
};

export function requireRole(
  ...roles: Role[]
): RequestHandler {
  return (_req, res, next) => {
    const user = res.locals.user as AuthUser | undefined;

    if (!user) {
      res.status(401).json({
        error: "AUTH_REQUIRED",
      });
      return;
    }

    if (!roles.includes(user.role)) {
      res.status(403).json({
        error: "ACCESS_DENIED",
        message: "You do not have permission.",
      });
      return;
    }

    next();
  };
}

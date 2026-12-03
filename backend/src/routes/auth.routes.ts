import { Router } from "express";
import bcrypt from "bcryptjs";
import { rateLimit } from "express-rate-limit";
import { pool } from "../config/database";
import { requireAuth } from "../middlewares/auth";
import type { AuthUser } from "../types/auth";

const router = Router();

const dummyHash = bcrypt.hashSync(
  "unused-dummy-password", 12
);

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: {
    error: "TOO_MANY_ATTEMPTS",
    message: "Please try again later.",
  },
});

router.post("/login", loginLimiter, async (req, res, next) => {
  try {
    const { username, password } = req.body ?? {};

    if (
      typeof username !== "string" ||
      typeof password !== "string" ||
      !username.trim() ||
      !password ||
      username.length > 80 ||
      Buffer.byteLength(password, "utf8") > 72
    ) {
      res.status(400).json({
        error: "INVALID_INPUT",
        message: "Invalid username or password.",
      });
      return;
    }

    const result = await pool.query<
      AuthUser & { password_hash: string }
    >(
      `SELECT id, username, full_name, role, password_hash
       FROM app_user
       WHERE username = $1 AND active = TRUE`,
      [username.trim()]
    );

    const account = result.rows[0];

    const validPassword = await bcrypt.compare(
      password,
      account?.password_hash ?? dummyHash
    );

    if (!account || !validPassword) {
      res.status(401).json({
        error: "INVALID_CREDENTIALS",
        message: "Incorrect username or password.",
      });
      return;
    }

    await new Promise<void>((resolve, reject) => {
      req.session.regenerate((error) => {
        if (error) reject(error);
        else resolve();
      });
    });

    req.session.userId = account.id;

    await new Promise<void>((resolve, reject) => {
      req.session.save((error) => {
        if (error) reject(error);
        else resolve();
      });
    });

    res.json({
      user: {
        id: account.id,
        username: account.username,
        full_name: account.full_name,
        role: account.role,
      },
    });

  } catch (error) {
    next(error);
  }
});

router.get("/me", requireAuth, (_req, res) => {
  res.json({ user: res.locals.user });
});

router.post("/logout", async (req, res, next) => {
  try {
    await new Promise<void>((resolve, reject) => {
      req.session.destroy((error) => {
        if (error) reject(error);
        else resolve();
      });
    });

    res.clearCookie("kitcage.sid", {
      path: "/",
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
    });

    res.json({
      message: "Logged out successfully.",
    });

  } catch (error) {
    next(error);
  }
});

export default router;

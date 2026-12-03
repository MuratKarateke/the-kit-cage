import dotenv from "dotenv";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { pool } from "./database";

dotenv.config();

const secret = process.env.SESSION_SECRET;

if (!secret || secret.length < 32) {
  throw new Error("A secure SESSION_SECRET is required.");
}

const PgSessionStore = connectPgSimple(session);

export const sessionMiddleware = session({
  name: "kitcage.sid",

  store: new PgSessionStore({
    pool,
    tableName: "app_session",
    createTableIfMissing: false,
  }),

  secret,
  resave: false,
  saveUninitialized: false,

  cookie: {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 8 * 60 * 60 * 1000,
    path: "/",
  },
});

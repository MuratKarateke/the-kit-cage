import dotenv from "dotenv";
import { Pool } from "pg";

dotenv.config();

export const pool = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5433),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  max: 10,
  connectionTimeoutMillis: 3000,
});

pool.on("error", (error) => {
  console.error("Database pool error:", error);
});

export async function testDatabaseConnection() {
  const result = await pool.query("SELECT NOW() AS time");
  return result.rows[0];
}

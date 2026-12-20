import dotenv from "dotenv";
import { Pool, type PoolConfig } from "pg";

dotenv.config();

const { databaseOptions }: { databaseOptions: () => PoolConfig } = require("../../scripts/db-config.cjs");

export const pool = new Pool({
  ...databaseOptions(),
  max: process.env.DATABASE_URL ? 5 : 10,
  idleTimeoutMillis: 20000,
});

pool.on("error", (error) => {
  console.error("Database pool error:", error);
});

export async function testDatabaseConnection() {
  const result = await pool.query("SELECT NOW() AS time");
  return result.rows[0];
}

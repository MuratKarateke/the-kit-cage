/* Idempotent first-administrator provisioning for hosts without a shell. */
const { Client } = require("pg");
const bcrypt = require("bcryptjs");
const { databaseOptions } = require("./db-config.cjs");

async function main() {
  const client = new Client(databaseOptions());
  await client.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(49182393)");
    const existing = await client.query("SELECT 1 FROM app_user WHERE role = 'admin' AND active = TRUE LIMIT 1");
    if (existing.rowCount) {
      await client.query("COMMIT");
      console.log("Active administrator exists; credentials unchanged.");
      return;
    }
    const username = process.env.BOOTSTRAP_ADMIN_USERNAME || "admin";
    const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
    if (!/^[A-Za-z0-9_.-]{1,80}$/.test(username) || !password ||
        password.length < 16 || Buffer.byteLength(password) > 72 ||
        password === "KitCageDemo2026!") {
      throw new Error("First deployment requires a unique BOOTSTRAP_ADMIN_PASSWORD (16–72 characters, at most 72 UTF-8 bytes).");
    }
    const inserted = await client.query(
      "INSERT INTO app_user(username,password_hash,full_name,role) VALUES($1,$2,'Administrator','admin') ON CONFLICT(username) DO NOTHING RETURNING id",
      [username, await bcrypt.hash(password, 12)]
    );
    if (!inserted.rowCount) throw new Error("Administrator username exists; no account was overwritten.");
    await client.query("COMMIT");
    console.log("Initial administrator created.");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally { await client.end(); }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });

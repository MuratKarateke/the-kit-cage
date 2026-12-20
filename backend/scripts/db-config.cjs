/* Shared connection settings for the application, migrations and admin bootstrap. */
function databaseOptions() {
  const raw = process.env.DATABASE_URL;
  if (raw) {
    let url;
    try { url = new URL(raw); }
    catch { throw new Error("DATABASE_URL must be a PostgreSQL connection URL."); }
    if (!["postgresql:", "postgres:"].includes(url.protocol) || !url.hostname || !url.username || !url.password) {
      throw new Error("DATABASE_URL must include a PostgreSQL host and credentials.");
    }
    // Migrations hold a session-level advisory lock. Use a direct connection.
    if (url.hostname.includes("-pooler.")) {
      throw new Error("Use the direct (connection pooling off) PostgreSQL URL.");
    }
    // Always verify the server certificate and hostname; never disable TLS.
    for (const key of ["sslmode", "sslcert", "sslkey", "sslrootcert", "ssl", "uselibpqcompat"]) {
      url.searchParams.delete(key);
    }
    url.searchParams.set("sslmode", "verify-full");
    return { connectionString: url.toString(), connectionTimeoutMillis: 20000, enableChannelBinding: true };
  }
  return {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 5433),
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    connectionTimeoutMillis: 3000,
  };
}
module.exports = { databaseOptions };

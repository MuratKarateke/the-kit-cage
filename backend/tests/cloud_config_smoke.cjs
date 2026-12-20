const assert = require("node:assert/strict");
const { databaseOptions } = require("../scripts/db-config.cjs");

delete process.env.DATABASE_URL;
process.env.DB_PORT = "5433";
assert.equal(databaseOptions().port, 5433);

process.env.DATABASE_URL = "postgresql://test:placeholder@ep-example.neon.tech/app?sslmode=disable&channel_binding=require";
let options = databaseOptions();
assert.equal(new URL(options.connectionString).searchParams.get("sslmode"), "verify-full");
assert.equal(options.enableChannelBinding, true);
assert.equal(options.connectionTimeoutMillis, 20000);

process.env.DATABASE_URL = "postgresql://test:placeholder@ep-example-pooler.neon.tech/app";
assert.throws(databaseOptions, /direct/);
process.env.DATABASE_URL = "invalid";
assert.throws(databaseOptions, /PostgreSQL/);
console.log("Cloud connection configuration checks passed.");

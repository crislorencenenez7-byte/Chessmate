"use strict";
const fs = require("fs");
const path = require("path");

// Applies every server/migrations/*.sql file once, in filename order, inside a transaction.
async function runMigrations(pool, dir = path.join(__dirname, "migrations")) {
  await pool.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
  const files = fs.readdirSync(dir).filter(f => f.endsWith(".sql")).sort();
  const applied = new Set((await pool.query("SELECT name FROM schema_migrations")).rows.map(r => r.name));
  const ran = [];
  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = fs.readFileSync(path.join(dir, file), "utf8");
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(sql);
      await client.query("INSERT INTO schema_migrations(name) VALUES($1)", [file]);
      await client.query("COMMIT");
      ran.push(file);
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw new Error(`Migration ${file} failed: ${error.message}`);
    } finally {
      client.release();
    }
  }
  return ran;
}

module.exports = { runMigrations };

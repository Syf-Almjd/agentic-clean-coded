import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Pool } from "pg";

/** Apply `NNN_name.up.sql` files in order, or roll back the latest with direction "down". */
export async function migrate(pool: Pool, dir: string, direction: "up" | "down" = "up"): Promise<string[]> {
  await pool.query("CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
  const applied = new Set((await pool.query<{ name: string }>("SELECT name FROM schema_migrations")).rows.map((r) => r.name));
  const names = readdirSync(dir).filter((f) => f.endsWith(".up.sql")).map((f) => f.replace(".up.sql", "")).sort();
  const todo = direction === "up" ? names.filter((n) => !applied.has(n)) : names.filter((n) => applied.has(n)).slice(-1);
  for (const name of todo) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(readFileSync(join(dir, `${name}.${direction}.sql`), "utf8"));
      await client.query(direction === "up" ? "INSERT INTO schema_migrations(name) VALUES ($1)" : "DELETE FROM schema_migrations WHERE name = $1", [name]);
      await client.query("COMMIT");
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }
  }
  return todo;
}

// Runs against real Postgres when DATABASE_URL is set (CI and `make test` with the stack up).
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { migrate } from "@app/service-kit";
import { PgUserRepo } from "../src/infrastructure/pg-user-repo.js";

const url = process.env.DATABASE_URL;
describe.skipIf(!url)("PgUserRepo + migrations", () => {
  const pool = new pg.Pool({ connectionString: url });
  const dir = fileURLToPath(new URL("../migrations", import.meta.url));
  beforeAll(async () => { await pool.query("DROP TABLE IF EXISTS users, schema_migrations"); await migrate(pool, dir); });
  afterAll(async () => { await pool.end(); });

  it("creates and finds a user, and refuses a duplicate", async () => {
    const repo = new PgUserRepo(pool);
    const u = { id: crypto.randomUUID(), email: "a@b.co", name: "A", passwordHash: "x:y" };
    expect(await repo.create(u)).toMatchObject(u);
    expect(await repo.create({ ...u, id: crypto.randomUUID() })).toBeNull();
    expect((await repo.findByEmail("a@b.co"))?.id).toBe(u.id);
  });

  it("migrations roll down and up again", async () => {
    expect(await migrate(pool, dir, "down")).toEqual(["001_users"]);
    expect(await migrate(pool, dir)).toEqual(["001_users"]);
  });
});

import { startTracing, loadConfig, migrate, callService } from "@app/service-kit";
await startTracing("identity");

import { fileURLToPath } from "node:url";
import pg from "pg";
import { z } from "zod";
import { SendEmailResponse } from "@app/contracts";
import { buildApp } from "./app.js";
import { PgUserRepo } from "./repo.js";

const cfg = loadConfig(z.object({
  PORT: z.coerce.number().default(4001),
  DATABASE_URL: z.string(),
  JWT_SECRET: z.string().min(8),
  NOTIFICATION_URL: z.url(),
}));

const pool = new pg.Pool({ connectionString: cfg.DATABASE_URL });
const migrations = fileURLToPath(new URL("../migrations", import.meta.url));
if (process.argv.includes("--migrate-down")) {
  console.log("rolled back:", await migrate(pool, migrations, "down"));
  process.exit(0);
}
await migrate(pool, migrations);
if (process.argv.includes("--migrate-only")) process.exit(0); // Helm pre-upgrade job

const app = buildApp({
  users: new PgUserRepo(pool),
  jwtSecret: cfg.JWT_SECRET,
  ready: async () => (await pool.query("SELECT 1")).rowCount === 1,
  notify: async (to, name, requestId) => {
    await callService(`${cfg.NOTIFICATION_URL}/emails`, { body: { to, template: "welcome", data: { name } }, requestId, response: SendEmailResponse });
  },
});
await app.listen({ port: cfg.PORT, host: "0.0.0.0" });

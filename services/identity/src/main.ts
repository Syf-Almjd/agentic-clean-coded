// Composition root: reads config, builds real adapters, starts the server.
import { startTracing, loadConfig, migrate } from "@app/service-kit";
await startTracing("identity");

import { fileURLToPath } from "node:url";
import pg from "pg";
import { z } from "zod";
import { buildApp } from "./app.js";
import { PgUserRepo } from "./infrastructure/pg-user-repo.js";
import { httpNotifier } from "./infrastructure/http-notifier.js";

const cfg = loadConfig(z.object({
  PORT: z.coerce.number().default(4001),
  DATABASE_URL: z.string(),
  JWT_SECRET: z.string().min(8),
  NOTIFICATION_URL: z.url(),
  RATE_LIMIT_LOGIN_PER_ACCOUNT: z.coerce.number().int().positive().default(5),
  RATE_LIMIT_LOGIN_PER_CLIENT: z.coerce.number().int().positive().default(20),
  RATE_LIMIT_REGISTER_PER_CLIENT: z.coerce.number().int().positive().default(10),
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
  notify: httpNotifier(cfg.NOTIFICATION_URL),
  jwtSecret: cfg.JWT_SECRET,
  limits: {
    loginPerAccount: cfg.RATE_LIMIT_LOGIN_PER_ACCOUNT,
    loginPerClient: cfg.RATE_LIMIT_LOGIN_PER_CLIENT,
    registerPerClient: cfg.RATE_LIMIT_REGISTER_PER_CLIENT,
  },
  ready: async () => (await pool.query("SELECT 1")).rowCount === 1,
});
await app.listen({ port: cfg.PORT, host: "0.0.0.0" });

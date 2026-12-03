import { startTracing, loadConfig } from "@app/service-kit";
await startTracing("gateway");

import { z } from "zod";
import { buildApp } from "./app.js";
import { routes } from "./routes.js";

const cfg = loadConfig(z.object({
  PORT: z.coerce.number().default(8080),
  WEB_ORIGIN: z.string().default("http://localhost:3000"),
  LEGACY_URL: z.url().optional(),
}));
const resolved = Object.fromEntries(Object.entries(routes).map(([p, env]) => {
  const url = process.env[env];
  if (!url) throw new Error(`Missing ${env} for gateway route /${p}`);
  return [p, url];
}));
const app = buildApp({ routes: resolved, legacy: cfg.LEGACY_URL, webOrigin: cfg.WEB_ORIGIN });
await app.listen({ port: cfg.PORT, host: "0.0.0.0" });

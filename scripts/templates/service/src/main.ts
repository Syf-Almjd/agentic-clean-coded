import { startTracing, loadConfig } from "@app/service-kit";
await startTracing("__NAME__");

import { z } from "zod";
import { buildApp } from "./app.js";

const cfg = loadConfig(z.object({ PORT: z.coerce.number().default(__PORT__) }));
await buildApp().listen({ port: cfg.PORT, host: "0.0.0.0" });

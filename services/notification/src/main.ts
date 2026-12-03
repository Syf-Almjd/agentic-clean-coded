import { startTracing, loadConfig } from "@app/service-kit";
await startTracing("notification");

import nodemailer from "nodemailer";
import { z } from "zod";
import { buildApp } from "./app.js";

const cfg = loadConfig(z.object({
  PORT: z.coerce.number().default(4002),
  SMTP_URL: z.string(),
  MAIL_FROM: z.string().default("no-reply@example.com"),
}));
const transport = nodemailer.createTransport(cfg.SMTP_URL);
const app = buildApp({ send: (m) => transport.sendMail({ from: cfg.MAIL_FROM, ...m }) });
await app.listen({ port: cfg.PORT, host: "0.0.0.0" });

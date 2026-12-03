import { createService } from "@app/service-kit";
import { registerRoutes } from "./http/routes.js";
import type { Mailer } from "./application/send-email.js";

export type { Mailer } from "./application/send-email.js";

export function buildApp({ send }: { send: Mailer }) {
  const app = createService({ name: "notification" });
  registerRoutes(app, send);
  return app;
}

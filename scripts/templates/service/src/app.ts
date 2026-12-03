import { createService } from "@app/service-kit";
import { registerRoutes } from "./http/routes.js";

export function buildApp() {
  const app = createService({ name: "__NAME__" });
  registerRoutes(app);
  return app;
}

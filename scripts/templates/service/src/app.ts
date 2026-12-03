import { createService } from "@app/service-kit";

export function buildApp() {
  const app = createService({ name: "__NAME__" });
  // Add routes here. Parse bodies with schemas from @app/contracts.
  return app;
}

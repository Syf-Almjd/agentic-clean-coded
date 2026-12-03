// Generates openapi.json (gateway paths) from the Zod route registry.
import { writeFileSync } from "node:fs";
import { z } from "zod";
import { routes, ErrorBody } from "../src/index.js";

const schema = (s: z.ZodType) => z.toJSONSchema(s, { target: "openapi-3.0" });
const paths: Record<string, Record<string, unknown>> = {};
for (const r of routes) {
  const p = `/${r.service}${r.path}`;
  paths[p] ??= {};
  paths[p][r.method.toLowerCase()] = {
    tags: [r.service],
    ...(r.request && { requestBody: { required: true, content: { "application/json": { schema: schema(r.request) } } } }),
    responses: {
      [r.status]: { description: "OK", content: { "application/json": { schema: schema(r.response) } } },
      default: { description: "Error", content: { "application/json": { schema: schema(ErrorBody) } } },
    },
  };
}
const doc = { openapi: "3.0.3", info: { title: "API", version: "0.0.0" }, servers: [{ url: "http://localhost:8080" }], paths };
writeFileSync(new URL("../openapi.json", import.meta.url), JSON.stringify(doc, null, 2) + "\n");
console.log(`openapi.json: ${routes.length} routes`);

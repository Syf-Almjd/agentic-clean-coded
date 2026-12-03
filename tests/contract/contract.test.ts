// Every route in packages/contracts must exist in its service, return the declared
// status, and match the declared response and error shapes.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { routes, ErrorBody, type Route } from "@app/contracts";
import { buildApp as identity } from "../../services/identity/src/app.js";
import { MemoryUserRepo } from "../../services/identity/src/infrastructure/memory-user-repo.js";
import { buildApp as notification } from "../../services/notification/src/app.js";

const apps = {
  identity: async () => {
    const app = identity({ users: new MemoryUserRepo(), notify: async () => {}, jwtSecret: "contract-secret" });
    await app.inject({ method: "POST", url: "/register", payload: examples["identity POST /register"] });
    return app;
  },
  notification: async () => notification({ send: async () => ({ messageId: "m" }) }),
};

// One valid example per route. A new route without an example fails the "covers every route" test.
const examples: Record<string, unknown> = {
  "identity POST /register": { email: "c@t.io", password: "password1", name: "C" },
  "identity POST /login": { email: "c@t.io", password: "password1" },
  "notification POST /emails": { to: "c@t.io", template: "welcome", data: { name: "C" } },
};
const key = (r: Route) => `${r.service} ${r.method} ${r.path}`;

describe("contracts", () => {
  it("covers every route with an example", () => {
    expect(routes.map(key).filter((k) => !(k in examples))).toEqual([]);
  });

  for (const r of routes) {
    it(`${key(r)} honours its contract`, async () => {
      const app = await apps[r.service]();
      // register is called once in setup, so use a fresh email for the register check
      const payload = key(r) === "identity POST /register" ? { ...(examples[key(r)] as object), email: "new@t.io" } : examples[key(r)];
      const ok = await app.inject({ method: r.method, url: r.path, payload: payload as object });
      expect(ok.statusCode).toBe(r.status);
      expect(() => r.response.parse(ok.json())).not.toThrow();

      if (r.request) {
        const bad = await app.inject({ method: r.method, url: r.path, payload: { nonsense: true } });
        expect(bad.statusCode).toBe(400);
        expect(() => ErrorBody.parse(bad.json())).not.toThrow();
      }
    });
  }

  it("openapi.json is up to date (run `make contract`)", () => {
    const doc = JSON.parse(readFileSync(new URL("../../packages/contracts/openapi.json", import.meta.url), "utf8"));
    expect(Object.keys(doc.paths).sort()).toEqual([...new Set(routes.map((r) => `/${r.service}${r.path}`))].sort());
  });
});

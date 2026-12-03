// Composition: builds the HTTP app from its dependencies. Tests pass fakes, main.ts passes real ones.
import { createService } from "@app/service-kit";
import { registerRoutes } from "./http/routes.js";
import { scryptHasher } from "./infrastructure/scrypt-hasher.js";
import { jwtTokens } from "./infrastructure/jwt-tokens.js";
import type { Notifier, PasswordHasher, UserRepo } from "./application/ports.js";

export type { Notifier } from "./application/ports.js";
export type Deps = { users: UserRepo; notify: Notifier; jwtSecret: string; hasher?: PasswordHasher; ready?: () => Promise<boolean> };

export function buildApp({ users, notify, jwtSecret, hasher = scryptHasher, ready }: Deps) {
  const app = createService({ name: "identity", ready });
  registerRoutes(app, { users, notify, hasher, tokens: jwtTokens(jwtSecret) });
  return app;
}

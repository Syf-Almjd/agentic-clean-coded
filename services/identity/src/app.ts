import { randomUUID } from "node:crypto";
import { SignJWT } from "jose";
import { RegisterRequest, LoginRequest, type User, type LoginResponse } from "@app/contracts";
import { createService, HttpError } from "@app/service-kit";
import type { UserRepo, UserRow } from "./repo.js";
import { hashPassword, verifyPassword } from "./password.js";

export type Notifier = (to: string, name: string, requestId: string) => Promise<void>;
export type Deps = { users: UserRepo; notify: Notifier; jwtSecret: string; ready?: () => Promise<boolean> };

const toUser = (r: UserRow): User => ({ id: r.id, email: r.email, name: r.name, createdAt: r.createdAt.toISOString() });

export function buildApp({ users, notify, jwtSecret, ready }: Deps) {
  const app = createService({ name: "identity", ready });
  const key = new TextEncoder().encode(jwtSecret);

  app.post("/register", async (req, reply) => {
    const body = RegisterRequest.parse(req.body);
    const row = await users.create({ id: randomUUID(), email: body.email.toLowerCase(), name: body.name, passwordHash: await hashPassword(body.password) });
    if (!row) throw new HttpError(409, "email_taken", "Email is already registered");
    // Best effort: registration succeeds even if notification is down.
    notify(row.email, row.name, String(req.id)).catch((err) => req.log.warn({ err }, "welcome email failed"));
    return reply.status(201).send(toUser(row));
  });

  app.post("/login", async (req): Promise<LoginResponse> => {
    const body = LoginRequest.parse(req.body);
    const row = await users.findByEmail(body.email.toLowerCase());
    if (!row || !(await verifyPassword(body.password, row.passwordHash))) {
      throw new HttpError(401, "invalid_credentials", "Email or password is wrong");
    }
    const token = await new SignJWT({ email: row.email }).setProtectedHeader({ alg: "HS256" }).setSubject(row.id).setIssuedAt().setExpirationTime("1h").sign(key);
    return { token, user: toUser(row) };
  });

  return app;
}

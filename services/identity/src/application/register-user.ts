import { randomUUID } from "node:crypto";
import { EmailTakenError, normalizeEmail, type User } from "../domain/user.js";
import type { Logger, Notifier, PasswordHasher, UserRepo } from "./ports.js";

export type RegisterInput = { email: string; password: string; name: string };
type Deps = { users: UserRepo; hasher: PasswordHasher; notify: Notifier };

export async function registerUser({ users, hasher, notify }: Deps, input: RegisterInput, ctx: { requestId: string; log: Logger }): Promise<User> {
  const user = await users.create({
    id: randomUUID(),
    email: normalizeEmail(input.email),
    name: input.name,
    passwordHash: await hasher.hash(input.password),
  });
  if (!user) throw new EmailTakenError();
  // Best effort: registration succeeds even if notification is down.
  notify(user.email, user.name, ctx.requestId).catch((err) => ctx.log.warn({ err }, "welcome email failed"));
  return user;
}

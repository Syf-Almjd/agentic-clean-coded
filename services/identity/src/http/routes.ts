// HTTP adapter: contracts in, use cases, contracts out. Domain errors become HTTP errors here and nowhere else.
import { RegisterRequest, LoginRequest, type User as UserDto, type LoginResponse } from "@app/contracts";
import rateLimit from "@fastify/rate-limit";
import { HttpError, type Service } from "@app/service-kit";
import { EmailTakenError, InvalidCredentialsError, type User } from "../domain/user.js";
import { registerUser } from "../application/register-user.js";
import { loginUser } from "../application/login-user.js";
import type { Notifier, PasswordHasher, TokenIssuer, UserRepo } from "../application/ports.js";

export type Limits = { loginPerMinute: number; registerPerMinute: number };
export type RouteDeps = { users: UserRepo; hasher: PasswordHasher; tokens: TokenIssuer; notify: Notifier; limits?: Limits };

const toDto = (u: User): UserDto => ({ id: u.id, email: u.email, name: u.name, createdAt: u.createdAt.toISOString() });

function toHttp(err: unknown): never {
  if (err instanceof EmailTakenError) throw new HttpError(409, "email_taken", err.message);
  if (err instanceof InvalidCredentialsError) throw new HttpError(401, "invalid_credentials", err.message);
  throw err;
}

// Brute-force protection. Counters live in memory per instance: use the plugin's Redis store when running several replicas.
// login: per client IP + email (guessing one account's password). register: per client IP (bulk sign-ups).
export const defaultLimits: Limits = { loginPerMinute: 5, registerPerMinute: 10 };

const tooMany = (_req: unknown, ctx: { after: string }) => new HttpError(429, "rate_limited", `Too many attempts. Try again in ${ctx.after}.`);
const loginKey = (req: { ip: string; body?: unknown }) => {
  const email = (req.body as { email?: unknown } | undefined)?.email;
  return `${req.ip}|${typeof email === "string" ? email.trim().toLowerCase() : ""}`;
};

export function registerRoutes(app: Service, deps: RouteDeps) {
  // Routes live in their own scope so the limiter is registered before they are declared.
  app.register(async (scope) => {
    await scope.register(rateLimit, { global: false, errorResponseBuilder: tooMany });
    declareRoutes(scope, deps);
  });
}

function declareRoutes(app: Service, deps: RouteDeps) {
  const { loginPerMinute, registerPerMinute } = deps.limits ?? defaultLimits;
  app.post("/register", { config: { rateLimit: { max: registerPerMinute, timeWindow: "1 minute" } } }, async (req, reply) => {
    const user = await registerUser(deps, RegisterRequest.parse(req.body), { requestId: String(req.id), log: req.log }).catch(toHttp);
    return reply.status(201).send(toDto(user));
  });

  // preHandler hook: the body is parsed, so the key can include the email.
  app.post("/login", { config: { rateLimit: { max: loginPerMinute, timeWindow: "1 minute", hook: "preHandler", keyGenerator: loginKey } } }, async (req): Promise<LoginResponse> => {
    const { token, user } = await loginUser(deps, LoginRequest.parse(req.body)).catch(toHttp);
    return { token, user: toDto(user) };
  });
}

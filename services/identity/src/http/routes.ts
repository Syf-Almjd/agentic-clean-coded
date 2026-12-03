// HTTP adapter: contracts in, use cases, contracts out. Domain errors become HTTP errors here and nowhere else.
import { RegisterRequest, LoginRequest, type User as UserDto, type LoginResponse } from "@app/contracts";
import { HttpError, type Service } from "@app/service-kit";
import { EmailTakenError, InvalidCredentialsError, type User } from "../domain/user.js";
import { registerUser } from "../application/register-user.js";
import { loginUser } from "../application/login-user.js";
import type { Notifier, PasswordHasher, TokenIssuer, UserRepo } from "../application/ports.js";

export type RouteDeps = { users: UserRepo; hasher: PasswordHasher; tokens: TokenIssuer; notify: Notifier };

const toDto = (u: User): UserDto => ({ id: u.id, email: u.email, name: u.name, createdAt: u.createdAt.toISOString() });

function toHttp(err: unknown): never {
  if (err instanceof EmailTakenError) throw new HttpError(409, "email_taken", err.message);
  if (err instanceof InvalidCredentialsError) throw new HttpError(401, "invalid_credentials", err.message);
  throw err;
}

export function registerRoutes(app: Service, deps: RouteDeps) {
  app.post("/register", async (req, reply) => {
    const user = await registerUser(deps, RegisterRequest.parse(req.body), { requestId: String(req.id), log: req.log }).catch(toHttp);
    return reply.status(201).send(toDto(user));
  });

  app.post("/login", async (req): Promise<LoginResponse> => {
    const { token, user } = await loginUser(deps, LoginRequest.parse(req.body)).catch(toHttp);
    return { token, user: toDto(user) };
  });
}

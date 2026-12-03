import { InvalidCredentialsError, normalizeEmail, type User } from "../domain/user.js";
import type { PasswordHasher, TokenIssuer, UserRepo } from "./ports.js";

type Deps = { users: UserRepo; hasher: PasswordHasher; tokens: TokenIssuer };

export async function loginUser({ users, hasher, tokens }: Deps, input: { email: string; password: string }): Promise<{ token: string; user: User }> {
  const user = await users.findByEmail(normalizeEmail(input.email));
  // Same error for unknown email and wrong password, so attackers can't probe accounts.
  if (!user || !(await hasher.verify(input.password, user.passwordHash))) throw new InvalidCredentialsError();
  return { token: await tokens.issue(user), user };
}

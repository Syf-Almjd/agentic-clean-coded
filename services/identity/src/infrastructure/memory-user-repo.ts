import type { NewUser, User } from "../domain/user.js";
import type { UserRepo } from "../application/ports.js";

/** In-memory repo for tests and contract checks. */
export class MemoryUserRepo implements UserRepo {
  private rows = new Map<string, User>();
  async create(u: NewUser) {
    if (this.rows.has(u.email)) return null;
    const user = { ...u, createdAt: new Date() };
    this.rows.set(u.email, user);
    return user;
  }
  async findByEmail(email: string) { return this.rows.get(email) ?? null; }
}

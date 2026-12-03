import type { Pool } from "pg";
import type { NewUser, User } from "../domain/user.js";
import type { UserRepo } from "../application/ports.js";

export class PgUserRepo implements UserRepo {
  constructor(private pool: Pool) {}
  async create(u: NewUser): Promise<User | null> {
    const r = await this.pool.query(
      `INSERT INTO users (id, email, name, password_hash) VALUES ($1, $2, $3, $4)
       ON CONFLICT (email) DO NOTHING RETURNING created_at`,
      [u.id, u.email, u.name, u.passwordHash],
    );
    return r.rowCount ? { ...u, createdAt: r.rows[0].created_at as Date } : null;
  }
  async findByEmail(email: string): Promise<User | null> {
    const r = await this.pool.query("SELECT id, email, name, password_hash, created_at FROM users WHERE email = $1", [email]);
    const x = r.rows[0];
    return x ? { id: x.id, email: x.email, name: x.name, passwordHash: x.password_hash, createdAt: x.created_at } : null;
  }
}

import type { Pool } from "pg";

export type UserRow = { id: string; email: string; name: string; passwordHash: string; createdAt: Date };

export interface UserRepo {
  create(u: Omit<UserRow, "createdAt">): Promise<UserRow | null>; // null = email taken
  findByEmail(email: string): Promise<UserRow | null>;
}

export class MemoryUserRepo implements UserRepo {
  private rows = new Map<string, UserRow>();
  async create(u: Omit<UserRow, "createdAt">) {
    if (this.rows.has(u.email)) return null;
    const row = { ...u, createdAt: new Date() };
    this.rows.set(u.email, row);
    return row;
  }
  async findByEmail(email: string) { return this.rows.get(email) ?? null; }
}

export class PgUserRepo implements UserRepo {
  constructor(private pool: Pool) {}
  async create(u: Omit<UserRow, "createdAt">) {
    const r = await this.pool.query(
      `INSERT INTO users (id, email, name, password_hash) VALUES ($1, $2, $3, $4)
       ON CONFLICT (email) DO NOTHING RETURNING created_at`,
      [u.id, u.email, u.name, u.passwordHash],
    );
    return r.rowCount ? { ...u, createdAt: r.rows[0].created_at as Date } : null;
  }
  async findByEmail(email: string) {
    const r = await this.pool.query("SELECT id, email, name, password_hash, created_at FROM users WHERE email = $1", [email]);
    const x = r.rows[0];
    return x ? { id: x.id, email: x.email, name: x.name, passwordHash: x.password_hash, createdAt: x.created_at } : null;
  }
}

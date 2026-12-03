// Ports: what the use cases need from the outside world. Infrastructure implements them.
import type { NewUser, User } from "../domain/user.js";

export interface UserRepo {
  create(user: NewUser): Promise<User | null>; // null = email taken
  findByEmail(email: string): Promise<User | null>;
}
export interface PasswordHasher {
  hash(password: string): Promise<string>;
  verify(password: string, hash: string): Promise<boolean>;
}
export interface TokenIssuer { issue(user: User): Promise<string>; }
export type Notifier = (to: string, name: string, requestId: string) => Promise<void>;
export type Logger = { warn(obj: object, msg: string): void };

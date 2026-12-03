// Domain: plain data and rules. No frameworks, no I/O.
export type User = { id: string; email: string; name: string; passwordHash: string; createdAt: Date };
export type NewUser = Omit<User, "createdAt">;

export class EmailTakenError extends Error { constructor() { super("Email is already registered"); } }
export class InvalidCredentialsError extends Error { constructor() { super("Email or password is wrong"); } }

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

// Use cases tested without HTTP or a database: fast, and they pin the business rules.
import { describe, it, expect, vi } from "vitest";
import { registerUser } from "./register-user.js";
import { loginUser } from "./login-user.js";
import { EmailTakenError, InvalidCredentialsError } from "../domain/user.js";
import { MemoryUserRepo } from "../infrastructure/memory-user-repo.js";
import type { PasswordHasher } from "./ports.js";

const hasher: PasswordHasher = { hash: async (p) => `h:${p}`, verify: async (p, h) => h === `h:${p}` };
const ctx = { requestId: "r1", log: { warn: vi.fn() } };
const input = { email: " Bo@X.io ", password: "pw-123456", name: "Bo" };

describe("registerUser", () => {
  it("normalizes the email and stores only the hash", async () => {
    const users = new MemoryUserRepo();
    const user = await registerUser({ users, hasher, notify: async () => {} }, input, ctx);
    expect(user.email).toBe("bo@x.io");
    expect(user.passwordHash).toBe("h:pw-123456");
  });
  it("throws EmailTakenError for a second registration", async () => {
    const deps = { users: new MemoryUserRepo(), hasher, notify: async () => {} };
    await registerUser(deps, input, ctx);
    await expect(registerUser(deps, input, ctx)).rejects.toBeInstanceOf(EmailTakenError);
  });
  it("logs, but does not fail, when the welcome email fails", async () => {
    const log = { warn: vi.fn() };
    await registerUser({ users: new MemoryUserRepo(), hasher, notify: () => Promise.reject(new Error("down")) }, input, { requestId: "r", log });
    await new Promise((r) => setTimeout(r, 0));
    expect(log.warn).toHaveBeenCalledOnce();
  });
});

describe("loginUser", () => {
  const tokens = { issue: async () => "tok" };
  it("returns a token for the right password", async () => {
    const users = new MemoryUserRepo();
    await registerUser({ users, hasher, notify: async () => {} }, input, ctx);
    expect(await loginUser({ users, hasher, tokens }, { email: "BO@x.io", password: "pw-123456" })).toMatchObject({ token: "tok" });
  });
  it("throws the same error for a wrong password and an unknown email", async () => {
    const users = new MemoryUserRepo();
    await registerUser({ users, hasher, notify: async () => {} }, input, ctx);
    await expect(loginUser({ users, hasher, tokens }, { email: "bo@x.io", password: "nope" })).rejects.toBeInstanceOf(InvalidCredentialsError);
    await expect(loginUser({ users, hasher, tokens }, { email: "no@x.io", password: "nope" })).rejects.toBeInstanceOf(InvalidCredentialsError);
  });
});

import { describe, it, expect, vi, beforeEach } from "vitest";
import { User, LoginResponse } from "@app/contracts";
import { buildApp, type Notifier } from "../app.js";
import { MemoryUserRepo } from "../infrastructure/memory-user-repo.js";

const alice = { email: "Alice@Example.com", password: "correct-horse", name: "Alice" };

describe("identity", () => {
  let notify: ReturnType<typeof vi.fn<Notifier>>;
  let app: ReturnType<typeof buildApp>;
  beforeEach(() => {
    notify = vi.fn<Notifier>().mockResolvedValue(undefined);
    app = buildApp({ users: new MemoryUserRepo(), notify, jwtSecret: "test-secret-123" });
  });
  const register = (payload: object = alice) => app.inject({ method: "POST", url: "/register", payload });

  it("registers a user, lowercases the email and returns the contract shape", async () => {
    const r = await register();
    expect(r.statusCode).toBe(201);
    const user = User.parse(r.json());
    expect(user.email).toBe("alice@example.com");
    expect(r.json()).not.toHaveProperty("passwordHash");
  });

  it("sends exactly one welcome email with the request id", async () => {
    await app.inject({ method: "POST", url: "/register", payload: alice, headers: { "x-request-id": "req-1" } });
    expect(notify).toHaveBeenCalledExactlyOnceWith("alice@example.com", "Alice", "req-1");
  });

  it("still registers when the notification service is down", async () => {
    notify.mockRejectedValue(new Error("ECONNREFUSED"));
    expect((await register()).statusCode).toBe(201);
  });

  it("rejects a duplicate email with 409, case-insensitively", async () => {
    await register();
    const r = await register({ ...alice, email: "alice@example.com" });
    expect(r.statusCode).toBe(409);
    expect(r.json().error.code).toBe("email_taken");
  });

  it.each([
    [{ ...alice, email: "nope" }],
    [{ ...alice, password: "short" }],
    [{ ...alice, name: "" }],
  ])("rejects invalid input %#", async (payload) => {
    expect((await register(payload)).statusCode).toBe(400);
  });

  it("logs in with the right password and returns a JWT", async () => {
    await register();
    const r = await app.inject({ method: "POST", url: "/login", payload: { email: "alice@example.com", password: alice.password } });
    expect(r.statusCode).toBe(200);
    expect(LoginResponse.parse(r.json()).token.split(".")).toHaveLength(3);
  });

  it("refuses a wrong password and an unknown email the same way", async () => {
    await register();
    const wrong = await app.inject({ method: "POST", url: "/login", payload: { email: alice.email, password: "wrong-password" } });
    const unknown = await app.inject({ method: "POST", url: "/login", payload: { email: "bob@example.com", password: "whatever1" } });
    expect(wrong.statusCode).toBe(401);
    expect(unknown.json().error.code).toBe(wrong.json().error.code);
  });

  it("rate-limits login per account: the 6th try in a minute gets 429, other accounts still work", async () => {
    await register();
    const attempt = (email: string) => app.inject({ method: "POST", url: "/login", payload: { email, password: "wrong-password" } });
    for (let i = 0; i < 5; i++) expect((await attempt("alice@example.com")).statusCode).toBe(401);
    const blocked = await attempt("ALICE@example.com"); // same account, different case
    expect(blocked.statusCode).toBe(429);
    expect(blocked.json().error.code).toBe("rate_limited");
    expect(blocked.json().error.requestId).toBeTruthy();
    expect((await attempt("bob@example.com")).statusCode).toBe(401);
  });

  it("rate-limits registration per client", async () => {
    const codes = [];
    for (let i = 0; i < 11; i++) codes.push((await register({ ...alice, email: `u${i}@example.com` })).statusCode);
    expect(codes.slice(0, 10).every((c) => c === 201)).toBe(true);
    expect(codes[10]).toBe(429);
  });

  it("also limits login per client across accounts, so one IP can't spray many accounts", async () => {
    const codes = [];
    for (let i = 0; i < 21; i++) {
      codes.push((await app.inject({ method: "POST", url: "/login", payload: { email: `x${i}@example.com`, password: "wrong-pass" } })).statusCode);
    }
    expect(codes.slice(0, 20).every((c) => c === 401)).toBe(true);
    expect(codes[20]).toBe(429);
  });
});

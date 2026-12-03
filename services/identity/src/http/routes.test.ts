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
});

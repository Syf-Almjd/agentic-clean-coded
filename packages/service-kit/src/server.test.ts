import { describe, it, expect } from "vitest";
import { z } from "zod";
import { createService, HttpError } from "./server.js";

describe("createService", () => {
  const app = createService({ name: "t" });
  app.get("/boom", async () => { throw new HttpError(409, "conflict", "taken"); });
  app.post("/zod", async (req) => z.object({ a: z.number() }).parse(req.body));

  it("echoes an incoming request id", async () => {
    const r = await app.inject({ url: "/health", headers: { "x-request-id": "abc" } });
    expect(r.headers["x-request-id"]).toBe("abc");
  });
  it("creates a request id when missing", async () => {
    const r = await app.inject({ url: "/health" });
    expect(r.headers["x-request-id"]).toMatch(/[0-9a-f-]{36}/);
  });
  it("maps HttpError to the shared error shape", async () => {
    const r = await app.inject({ url: "/boom", headers: { "x-request-id": "r1" } });
    expect(r.statusCode).toBe(409);
    expect(r.json()).toEqual({ error: { code: "conflict", message: "taken", requestId: "r1" } });
  });
  it("maps Zod errors to 400", async () => {
    const r = await app.inject({ method: "POST", url: "/zod", payload: { a: "x" } });
    expect(r.statusCode).toBe(400);
    expect(r.json().error.code).toBe("invalid_request");
  });
});

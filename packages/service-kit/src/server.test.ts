import { describe, it, expect } from "vitest";
import { z } from "zod";
import { createService, HttpError, parseTrustProxy } from "./server.js";

describe("createService", () => {
  const app = createService({ name: "t" });
  app.get("/boom", async () => { throw new HttpError(409, "conflict", "taken"); });
  app.post("/zod", async (req) => { z.object({ a: z.number() }).parse(req.body); return { ok: true }; });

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

  it("tags every request log line with the service and the request id", async () => {
    const lines: Record<string, unknown>[] = [];
    const logged = createService({ name: "svc", logStream: { write: (l) => lines.push(JSON.parse(l)) } });
    logged.get("/work", async (req) => { req.log.info("doing work"); return {}; });
    await logged.inject({ url: "/work", headers: { "x-request-id": "trace-42" } });
    const requestLines = lines.filter((l) => l.requestId !== undefined);
    expect(requestLines.length).toBeGreaterThanOrEqual(3); // incoming, our line, completed
    expect(requestLines.every((l) => l.requestId === "trace-42" && l.service === "svc")).toBe(true);
    expect(lines.some((l) => l.msg === "doing work" && l.requestId === "trace-42")).toBe(true);
  });

  it("keeps the status of framework 4xx errors instead of turning them into 500", async () => {
    const r = await app.inject({ method: "POST", url: "/zod", payload: "x".repeat(2_000_000), headers: { "content-type": "application/json" } });
    expect(r.statusCode).toBe(413);
    expect(r.json().error.code).toBe("fst_err_ctp_body_too_large");
  });

  it("hides messages of non-Fastify 4xx errors", async () => {
    const leaky = createService({ name: "t" });
    leaky.get("/leak", async () => { throw Object.assign(new Error("upstream http://10.0.0.5/internal said 404"), { statusCode: 404 }); });
    const r = await leaky.inject({ url: "/leak" });
    expect(r.statusCode).toBe(404);
    expect(r.json().error).toMatchObject({ code: "client_error", message: "Request rejected" });
  });
});

describe("parseTrustProxy", () => {
  it.each([[undefined, false], ["", false], ["false", false], ["1", 1], ["10.0.0.0/8, 10.1.0.0/16", ["10.0.0.0/8", "10.1.0.0/16"]]])("%s", (v, want) => {
    expect(parseTrustProxy(v)).toEqual(want);
  });
  it("refuses true, which trusts client-written headers", () => {
    expect(() => parseTrustProxy("true")).toThrow(/hop count/);
  });
});

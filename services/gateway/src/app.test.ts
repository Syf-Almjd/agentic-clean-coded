import { describe, it, expect, vi } from "vitest";
import { buildApp } from "./app.js";

const ok = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("gateway", () => {
  it("forwards to the matching upstream with the prefix stripped and the request id kept", async () => {
    const f = vi.fn<typeof fetch>().mockResolvedValue(ok({ id: "u1" }, 201));
    const app = buildApp({ routes: { identity: "http://identity:4001" }, webOrigin: "http://web", fetch: f });
    const r = await app.inject({ method: "POST", url: "/identity/register", payload: { a: 1 }, headers: { "x-request-id": "rq" } });
    expect(r.statusCode).toBe(201);
    expect(r.json()).toEqual({ id: "u1" });
    const [url, init] = f.mock.calls[0]!;
    expect(url).toBe("http://identity:4001/register");
    expect((init!.headers as Record<string, string>)["x-request-id"]).toBe("rq");
  });

  it("sends unmatched paths to legacy when configured", async () => {
    const f = vi.fn<typeof fetch>().mockResolvedValue(ok({}));
    const app = buildApp({ routes: {}, legacy: "http://legacy:9000", webOrigin: "*", fetch: f });
    await app.inject({ url: "/old/thing?x=1" });
    expect(f.mock.calls[0]![0]).toBe("http://legacy:9000/old/thing?x=1");
  });

  it("returns 404 for unmatched paths without legacy", async () => {
    const r = await buildApp({ routes: {}, webOrigin: "*" }).inject({ url: "/nope" });
    expect(r.statusCode).toBe(404);
  });

  it("returns 502 with the shared error shape when the upstream is down", async () => {
    const f = vi.fn<typeof fetch>().mockRejectedValue(new Error("ECONNREFUSED"));
    const r = await buildApp({ routes: { identity: "http://x" }, webOrigin: "*", fetch: f }).inject({ url: "/identity/login", method: "POST", payload: {} });
    expect(r.statusCode).toBe(502);
    expect(r.json().error.code).toBe("bad_gateway");
  });

  it("answers CORS preflight", async () => {
    const r = await buildApp({ routes: {}, webOrigin: "http://web" }).inject({ method: "OPTIONS", url: "/identity/register" });
    expect(r.statusCode).toBe(204);
    expect(r.headers["access-control-allow-origin"]).toBe("http://web");
  });

  it("overwrites x-forwarded-for with the client IP so clients can't spoof it", async () => {
    const f = vi.fn<typeof fetch>().mockResolvedValue(ok({}));
    const app = buildApp({ routes: { identity: "http://identity" }, webOrigin: "*", fetch: f });
    await app.inject({ method: "POST", url: "/identity/login", payload: {}, headers: { "x-forwarded-for": "6.6.6.6" }, remoteAddress: "10.0.0.7" });
    expect((f.mock.calls[0]![1]!.headers as Record<string, string>)["x-forwarded-for"]).toBe("10.0.0.7");
  });

  it("behind one ingress hop, forwards the IP the ingress saw, not the client's forged leftmost entry", async () => {
    const f = vi.fn<typeof fetch>().mockResolvedValue(ok({}));
    const app = buildApp({ routes: { identity: "http://identity" }, webOrigin: "*", fetch: f, trustProxy: 1 });
    // client sent "6.6.6.6", the ingress (10.0.0.2) appended the real client 203.0.113.9
    await app.inject({ method: "POST", url: "/identity/login", payload: {}, remoteAddress: "10.0.0.2", headers: { "x-forwarded-for": "6.6.6.6, 203.0.113.9" } });
    expect((f.mock.calls[0]![1]!.headers as Record<string, string>)["x-forwarded-for"]).toBe("203.0.113.9");
  });
});

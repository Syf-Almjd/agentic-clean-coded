import { test, expect } from "@playwright/test";
import { API, uniqueEmail } from "./helpers";

test("every API response carries a request id that the caller can set", async ({ request }) => {
  const r = await request.post(`${API}/identity/login`, { data: { email: uniqueEmail(), password: "nope-nope" }, headers: { "x-request-id": "e2e-trace-1" } });
  expect(r.status()).toBe(401);
  expect(r.headers()["x-request-id"]).toBe("e2e-trace-1");
  expect((await r.json()).error.requestId).toBe("e2e-trace-1");
});

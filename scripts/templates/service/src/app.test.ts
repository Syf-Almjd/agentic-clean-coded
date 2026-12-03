import { describe, it, expect } from "vitest";
import { buildApp } from "./app.js";

describe("__NAME__", () => {
  it("is healthy", async () => {
    const r = await buildApp().inject({ url: "/health" });
    expect(r.json()).toEqual({ status: "ok", service: "__NAME__" });
  });
});

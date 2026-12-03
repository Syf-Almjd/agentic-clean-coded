// Template for the archaeologist. Replace with one test per legacy route.
import { describe, it, expect } from "vitest";
import { characterize, normalize } from "../characterize.js";

describe.skipIf(!process.env.TARGET)("legacy behaviour", () => {
  it("GET /health", () => characterize("health", "/health"));
});

describe("normalize", () => {
  it("masks volatile keys and sorts keys so snapshots are stable", () => {
    expect(normalize({ b: 1, id: "x", nested: [{ createdAt: "t", name: "n" }] })).toEqual({ b: 1, id: "<id>", nested: [{ createdAt: "<createdAt>", name: "n" }] });
  });
});

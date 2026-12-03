import { describe, it, expect } from "vitest";
import { z } from "zod";
import { loadConfig } from "./config.js";

const schema = z.object({ PORT: z.coerce.number().default(8080), LEGACY_URL: z.url().optional(), SECRET: z.string() });

describe("loadConfig", () => {
  it("treats empty values as unset", () => {
    expect(loadConfig(schema, { PORT: "", LEGACY_URL: "", SECRET: "s" })).toEqual({ PORT: 8080, SECRET: "s" });
  });
  it("lists every invalid variable", () => {
    expect(() => loadConfig(schema, { LEGACY_URL: "nope" })).toThrow(/LEGACY_URL[\s\S]*SECRET/);
  });
});

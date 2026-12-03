import { describe, it, expect } from "vitest";
import { renderEmail, UnknownTemplateError } from "./templates.js";

describe("renderEmail", () => {
  it("renders a known template", () => {
    expect(renderEmail("welcome", { name: "Ann" }).subject).toBe("Welcome, Ann");
  });
  it.each(["nope", "constructor", "__proto__", "toString"])("rejects %s without calling anything", (name) => {
    expect(() => renderEmail(name, {})).toThrow(UnknownTemplateError);
  });
});

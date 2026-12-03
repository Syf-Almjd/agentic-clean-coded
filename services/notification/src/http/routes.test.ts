import { describe, it, expect, vi } from "vitest";
import { SendEmailResponse } from "@app/contracts";
import { buildApp, type Mailer } from "../app.js";

describe("notification", () => {
  it("renders the welcome template and sends it with the request id", async () => {
    const send = vi.fn<Mailer>().mockResolvedValue({ messageId: "m1" });
    const app = buildApp({ send });
    const r = await app.inject({ method: "POST", url: "/emails", headers: { "x-request-id": "req-9" }, payload: { to: "a@b.co", template: "welcome", data: { name: "Ann" } } });
    expect(r.statusCode).toBe(202);
    expect(SendEmailResponse.parse(r.json())).toEqual({ id: "m1", status: "sent" });
    expect(send).toHaveBeenCalledExactlyOnceWith({ to: "a@b.co", subject: "Welcome, Ann", text: "Hi Ann, your account is ready.", headers: { "x-request-id": "req-9" } });
  });

  it("rejects an unknown template without sending", async () => {
    const send = vi.fn<Mailer>();
    const r = await buildApp({ send }).inject({ method: "POST", url: "/emails", payload: { to: "a@b.co", template: "spam", data: {} } });
    expect(r.statusCode).toBe(400);
    expect(send).not.toHaveBeenCalled();
  });

  it("returns 500 with the shared error shape when SMTP fails", async () => {
    const send = vi.fn<Mailer>().mockRejectedValue(new Error("smtp down"));
    const r = await buildApp({ send }).inject({ method: "POST", url: "/emails", payload: { to: "a@b.co", template: "welcome", data: {} } });
    expect(r.statusCode).toBe(500);
    expect(r.json().error.code).toBe("internal");
  });
});

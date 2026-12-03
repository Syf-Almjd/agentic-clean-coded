import { renderEmail, type TemplateName } from "../domain/templates.js";

// Port: infrastructure (SMTP) implements it. One-way action: every call sends a real email in production.
export type Mailer = (msg: { to: string; subject: string; text: string; headers: Record<string, string> }) => Promise<{ messageId: string }>;

export async function sendEmail(send: Mailer, input: { to: string; template: TemplateName; data: Record<string, string> }, requestId: string) {
  const { subject, text } = renderEmail(input.template, input.data);
  const { messageId } = await send({ to: input.to, subject, text, headers: { "x-request-id": requestId } });
  return { messageId };
}

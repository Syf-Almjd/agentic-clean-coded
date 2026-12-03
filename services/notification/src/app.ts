import { SendEmailRequest, type SendEmailResponse } from "@app/contracts";
import { createService } from "@app/service-kit";
import { templates } from "./templates.js";

export type Mailer = (msg: { to: string; subject: string; text: string; headers: Record<string, string> }) => Promise<{ messageId: string }>;

export function buildApp({ send }: { send: Mailer }) {
  const app = createService({ name: "notification" });
  app.post("/emails", async (req, reply) => {
    const body = SendEmailRequest.parse(req.body);
    const { subject, text } = templates[body.template](body.data);
    const { messageId } = await send({ to: body.to, subject, text, headers: { "x-request-id": String(req.id) } });
    req.log.info({ to: body.to, template: body.template, messageId }, "email sent");
    const res: SendEmailResponse = { id: messageId, status: "sent" };
    return reply.status(202).send(res);
  });
  return app;
}

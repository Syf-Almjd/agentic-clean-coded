import type { Service } from "@app/service-kit";
import { SendEmailRequest, type SendEmailResponse } from "@app/contracts";
import { sendEmail, type Mailer } from "../application/send-email.js";

export function registerRoutes(app: Service, send: Mailer) {
  app.post("/emails", async (req, reply) => {
    const body = SendEmailRequest.parse(req.body);
    const { messageId } = await sendEmail(send, body, String(req.id));
    req.log.info({ to: body.to, template: body.template, messageId }, "email sent");
    const res: SendEmailResponse = { id: messageId, status: "sent" };
    return reply.status(202).send(res);
  });
}

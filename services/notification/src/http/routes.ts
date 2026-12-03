import { SendEmailRequest, type SendEmailResponse } from "@app/contracts";
import { HttpError, type Service } from "@app/service-kit";
import { sendEmail, type Mailer } from "../application/send-email.js";
import { UnknownTemplateError } from "../domain/templates.js";

export function registerRoutes(app: Service, send: Mailer) {
  app.post("/emails", async (req, reply) => {
    const body = SendEmailRequest.parse(req.body);
    const { messageId } = await sendEmail(send, body, String(req.id)).catch((err: unknown) => {
      if (err instanceof UnknownTemplateError) throw new HttpError(400, "unknown_template", err.message);
      throw err;
    });
    req.log.info({ to: body.to, template: body.template, messageId }, "email sent");
    const res: SendEmailResponse = { id: messageId, status: "sent" };
    return reply.status(202).send(res);
  });
}

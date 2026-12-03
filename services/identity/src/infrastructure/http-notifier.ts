import { SendEmailResponse } from "@app/contracts";
import { callService } from "@app/service-kit";
import type { Notifier } from "../application/ports.js";

export const httpNotifier = (baseUrl: string): Notifier => async (to, name, requestId) => {
  await callService(`${baseUrl}/emails`, { body: { to, template: "welcome", data: { name } }, requestId, response: SendEmailResponse });
};

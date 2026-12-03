import type { SendEmailRequest } from "@app/contracts";

type Rendered = { subject: string; text: string };
export const templates: Record<SendEmailRequest["template"], (d: Record<string, string>) => Rendered> = {
  welcome: (d) => ({ subject: `Welcome, ${d.name ?? "there"}`, text: `Hi ${d.name ?? "there"}, your account is ready.` }),
};

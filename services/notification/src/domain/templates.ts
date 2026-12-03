// Domain: what each email says. Pure functions, no I/O.
export type TemplateName = "welcome";
export type Email = { subject: string; text: string };

export class UnknownTemplateError extends Error {
  constructor(name: string) { super(`Unknown email template: ${name}`); }
}

const welcome = (d: Record<string, string>): Email => ({
  subject: `Welcome, ${d.name ?? "there"}`,
  text: `Hi ${d.name ?? "there"}, your account is ready.`,
});

// An explicit switch, not a lookup by name: request input can only ever reach the templates listed here.
export function renderEmail(name: string, data: Record<string, string>): Email {
  switch (name) {
    case "welcome": return welcome(data);
    default: throw new UnknownTemplateError(name);
  }
}

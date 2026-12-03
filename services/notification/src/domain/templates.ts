// Domain: what each email says. Pure functions, no I/O.
export type TemplateName = "welcome";
export type Email = { subject: string; text: string };
type Render = (data: Record<string, string>) => Email;

export class UnknownTemplateError extends Error {
  constructor(name: string) { super(`Unknown email template: ${name}`); }
}

// A Map, not an object: a name from a request can never reach inherited properties like "constructor".
const templates = new Map<string, Render>([
  ["welcome", (d) => ({ subject: `Welcome, ${d.name ?? "there"}`, text: `Hi ${d.name ?? "there"}, your account is ready.` })],
]);

export function renderEmail(name: string, data: Record<string, string>): Email {
  const render = templates.get(name);
  if (!render) throw new UnknownTemplateError(name);
  return render(data);
}

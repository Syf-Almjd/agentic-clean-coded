// Domain: what each email says. Pure functions, no I/O.
export type TemplateName = "welcome";
export type Email = { subject: string; text: string };

export const templates: Record<TemplateName, (data: Record<string, string>) => Email> = {
  welcome: (d) => ({ subject: `Welcome, ${d.name ?? "there"}`, text: `Hi ${d.name ?? "there"}, your account is ready.` }),
};

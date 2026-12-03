export const API = process.env.API_URL ?? "http://localhost:8080";
export const MAILPIT = process.env.MAILPIT_URL ?? "http://localhost:8025";
export const uniqueEmail = () => `e2e-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`;

/** Poll Mailpit for a message to `to`. Proves the one-way action happened, safely. */
export async function waitForEmail(to: string, timeoutMs = 10_000): Promise<{ Subject: string }> {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    const r = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${to}`)}`);
    const { messages } = (await r.json()) as { messages: { Subject: string }[] };
    if (messages.length) return messages[0]!;
    await new Promise((res) => setTimeout(res, 300));
  }
  throw new Error(`No email to ${to} within ${timeoutMs}ms`);
}

import { z } from "zod";

/**
 * Call another service through its contract. Forwards the request ID and
 * validates the response, so contract drift fails loudly at the boundary.
 */
export async function callService<T extends z.ZodType>(
  url: string,
  opts: { method?: string; body?: unknown; requestId?: string; response: T; timeoutMs?: number },
): Promise<z.infer<T>> {
  const res = await fetch(url, {
    method: opts.method ?? (opts.body ? "POST" : "GET"),
    headers: { "content-type": "application/json", ...(opts.requestId && { "x-request-id": opts.requestId }) },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
    signal: AbortSignal.timeout(opts.timeoutMs ?? 5000),
  });
  if (!res.ok) throw new Error(`${url} responded ${res.status}: ${await res.text()}`);
  return opts.response.parse(await res.json());
}

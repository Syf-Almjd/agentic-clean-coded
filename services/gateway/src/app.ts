import { createService } from "@app/service-kit";

export type Upstreams = { routes: Record<string, string>; legacy?: string; webOrigin: string; fetch?: typeof fetch; trustProxy?: number | string[] };

const HOP = new Set(["host", "connection", "content-length", "transfer-encoding"]);

export function buildApp({ routes, legacy, webOrigin, fetch: f = fetch, trustProxy }: Upstreams) {
  const app = createService({ name: "gateway", ...(trustProxy !== undefined && { trustProxy }) });

  app.addHook("onRequest", async (req, reply) => {
    reply.header("access-control-allow-origin", webOrigin);
    reply.header("access-control-allow-headers", "content-type, authorization, x-request-id");
    reply.header("access-control-expose-headers", "x-request-id");
    if (req.method === "OPTIONS") return reply.status(204).send();
  });

  app.all("/*", async (req, reply) => {
    const [, prefix = "", ...rest] = req.url.split("/");
    const upstream = routes[prefix] ? `${routes[prefix]}/${rest.join("/")}` : legacy ? `${legacy}${req.url}` : null;
    if (!upstream) return reply.status(404).send({ error: { code: "not_found", message: `No route for ${req.url}`, requestId: String(req.id) } });

    const headers: Record<string, string> = {};
    for (const [k, v] of Object.entries(req.headers)) if (!HOP.has(k) && typeof v === "string") headers[k] = v;
    headers["x-request-id"] = String(req.id);
    // Upstreams rate-limit by client. Overwrite, never append: a client must not be able to choose its own IP.
    headers["x-forwarded-for"] = req.ip;
    try {
      const res = await f(upstream, {
        method: req.method,
        headers,
        body: ["GET", "HEAD"].includes(req.method) ? undefined : JSON.stringify(req.body ?? {}),
        signal: AbortSignal.timeout(10_000),
      });
      reply.status(res.status).header("content-type", res.headers.get("content-type") ?? "application/json");
      return reply.send(Buffer.from(await res.arrayBuffer()));
    } catch (err) {
      req.log.error({ err, upstream }, "upstream unreachable");
      return reply.status(502).send({ error: { code: "bad_gateway", message: `${prefix || "legacy"} is unavailable`, requestId: String(req.id) } });
    }
  });
  return app;
}

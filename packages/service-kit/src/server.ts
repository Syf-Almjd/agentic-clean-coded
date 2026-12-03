import Fastify, { LogController, type FastifyInstance } from "fastify";
import { randomUUID } from "node:crypto";
import { z } from "zod";

export class HttpError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}

export type ServiceOptions = {
  name: string;
  logLevel?: string;
  ready?: () => Promise<boolean>;
  /** Where JSON log lines go. Defaults to stdout. Tests pass a collector. */
  logStream?: { write(line: string): void };
  /**
   * How many proxies in front of this service to trust for x-forwarded-for (or a list of proxy IPs/CIDRs).
   * Use a hop count, never `true`: `true` trusts the leftmost entry, which the client writes.
   */
  trustProxy?: number | string[];
};

/** TRUST_PROXY env: "" or "false" → none · "1" → one hop · "10.0.0.0/8,10.1.0.0/16" → those proxies. */
export function parseTrustProxy(v: string | undefined): number | string[] | false {
  if (!v || v === "false") return false;
  if (/^\d+$/.test(v)) return Number(v);
  if (v === "true") throw new Error("TRUST_PROXY=true trusts client-written headers. Use a hop count such as 1.");
  return v.split(",").map((x) => x.trim()).filter(Boolean);
}

/**
 * Every service starts here: JSON logs tagged with service + request ID,
 * x-request-id in and out, Zod errors as 400, one error shape, /health and /ready.
 */
export function createService({
  name, logLevel = process.env.LOG_LEVEL ?? "info", ready, logStream, trustProxy = parseTrustProxy(process.env.TRUST_PROXY) || undefined,
}: ServiceOptions): FastifyInstance {
  const app = Fastify({
    // A hop count becomes "trust the nearest n addresses", the same rule as Fastify's numeric option, typed.
    trustProxy: typeof trustProxy === "number" ? (_addr: string, hop: number) => hop < trustProxy : (trustProxy ?? false),
    logger: {
      level: process.env.NODE_ENV === "test" && !logStream ? "silent" : logLevel,
      base: { service: name },
      ...(logStream && { stream: logStream }),
    },
    genReqId: (req) => (req.headers["x-request-id"] as string | undefined) ?? randomUUID(),
    logController: new LogController({ requestIdLogLabel: "requestId" }),
  });

  app.addHook("onSend", async (req, reply) => { reply.header("x-request-id", req.id); });

  app.setErrorHandler((err, req, reply) => {
    const requestId = String(req.id);
    if (err instanceof z.ZodError) {
      return reply.status(400).send({ error: { code: "invalid_request", message: z.prettifyError(err), requestId } });
    }
    if (err instanceof HttpError) {
      return reply.status(err.status).send({ error: { code: err.code, message: err.message, requestId } });
    }
    // Errors with a 4xx status (body too large, bad content type) keep it. Only Fastify's own messages are shown:
    // any other library's message may carry internal details.
    const status = (err as { statusCode?: number }).statusCode;
    if (status && status >= 400 && status < 500) {
      const code = String((err as { code?: string }).code ?? "");
      const fastify = code.startsWith("FST_");
      return reply.status(status).send({
        error: { code: fastify ? code.toLowerCase() : "client_error", message: fastify ? (err as Error).message : "Request rejected", requestId },
      });
    }
    req.log.error({ err }, "unhandled error");
    return reply.status(500).send({ error: { code: "internal", message: "Internal error", requestId } });
  });

  app.get("/health", async () => ({ status: "ok", service: name }));
  app.get("/ready", async (_req, reply) => {
    const ok = ready ? await ready().catch(() => false) : true;
    return reply.status(ok ? 200 : 503).send({ status: ok ? "ready" : "not_ready" });
  });
  return app;
}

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
  /** Trust x-forwarded-for from the gateway so request.ip is the real client. Only for services clients can't reach directly. */
  trustProxy?: boolean;
};

/**
 * Every service starts here: JSON logs tagged with service + request ID,
 * x-request-id in and out, Zod errors as 400, one error shape, /health and /ready.
 */
export function createService({
  name, logLevel = process.env.LOG_LEVEL ?? "info", ready, logStream, trustProxy = process.env.TRUST_PROXY === "true",
}: ServiceOptions): FastifyInstance {
  const app = Fastify({
    trustProxy,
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
    // Framework and plugin errors with a 4xx status (body too large, bad content type, rate limited) keep it.
    const status = (err as { statusCode?: number }).statusCode;
    if (status && status >= 400 && status < 500) {
      const code = String((err as { code?: string }).code ?? "client_error").toLowerCase();
      return reply.status(status).send({ error: { code, message: (err as Error).message, requestId } });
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

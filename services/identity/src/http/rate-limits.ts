// Brute-force protection for identity routes.
// Counters are in memory per pod, so the effective limit is (limit × replicas). Use the plugin's Redis store
// (`redis` option) when an exact cluster-wide limit matters.
import rateLimit from "@fastify/rate-limit";
import { HttpError, type Service } from "@app/service-kit";

export type Limits = {
  loginPerAccount: number;   // per client IP + email: guessing one account's password
  loginPerClient: number;    // per client IP, any email: spraying many accounts, or flushing per-account counters
  registerPerClient: number; // per client IP: bulk sign-ups
};
export const defaultLimits: Limits = { loginPerAccount: 5, loginPerClient: 20, registerPerClient: 10 };

const WINDOW = "1 minute";
const tooMany = (after = "a minute") => new HttpError(429, "rate_limited", `Too many attempts. Try again in ${after}.`);

/** Registers the limiter in this scope. Call before declaring routes. */
export async function registerLimiter(scope: Service) {
  // A large LRU so junk keys can't evict a real account's counter.
  await scope.register(rateLimit, { global: false, cache: 50_000, errorResponseBuilder: (_req, ctx) => tooMany(ctx.after) });
}

export const perClient = (max: number) => ({ rateLimit: { max, timeWindow: WINDOW } });

export const perAccount = (max: number) => ({
  rateLimit: {
    max,
    timeWindow: WINDOW,
    hook: "preHandler" as const, // body is parsed here, so the key can include the email
    keyGenerator: (req: { ip: string; body?: unknown }) => {
      const email = (req.body as { email?: unknown } | undefined)?.email;
      return `${req.ip}|${typeof email === "string" ? email.trim().toLowerCase() : ""}`;
    },
  },
});

/** A second, per-client limit for a route that already has a per-account one. Use as an onRequest hook. */
export function clientGuard(scope: Service, max: number) {
  const check = scope.createRateLimit({ max, timeWindow: WINDOW });
  return async (req: Parameters<typeof check>[0]) => {
    const r = await check(req);
    if (!r.isAllowed && r.isExceeded) throw tooMany();
  };
}

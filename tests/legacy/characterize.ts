// Characterization helper for adopting code from slop/.
// 1. Record against legacy:   TARGET=http://localhost:9000 pnpm --filter legacy-tests record
// 2. Verify a moved slice:    TARGET=http://localhost:8080 pnpm --filter legacy-tests test
// Snapshots must match exactly. A difference means behaviour changed. Fix the port, not the snapshot.
import { expect } from "vitest";

export const TARGET = process.env.TARGET ?? "http://localhost:9000";

// Values that differ on every run. Extend per project, and record why in the adoption spec.
const VOLATILE = /^(id|.*_?id|createdAt|updatedAt|created_at|updated_at|token|requestId|timestamp)$/i;

export function normalize(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(normalize);
  if (v && typeof v === "object") {
    return Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, VOLATILE.test(k) ? `<${k}>` : normalize(x)]));
  }
  return v;
}

export async function characterize(name: string, path: string, init: RequestInit = {}) {
  const res = await fetch(`${TARGET}${path}`, { ...init, headers: { "content-type": "application/json", ...init.headers } });
  const text = await res.text();
  let body: unknown = text;
  try { body = JSON.parse(text); } catch { /* keep text */ }
  expect({ status: res.status, contentType: res.headers.get("content-type")?.split(";")[0], body: normalize(body) }).toMatchSnapshot(name);
}

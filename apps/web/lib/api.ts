// The only place the web app talks to the network. Validates both directions with the shared contracts.
import { z } from "zod";
import { ErrorBody } from "@app/contracts";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function post<T extends z.ZodType>(path: string, body: unknown, response: T): Promise<z.infer<T>> {
  let res: Response;
  try {
    res = await fetch(`${API}${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    throw new ApiError(0, "Can't reach the server. Try again.");
  }
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, ErrorBody.safeParse(json).data?.error.message ?? `Request failed (${res.status})`);
  return response.parse(json);
}

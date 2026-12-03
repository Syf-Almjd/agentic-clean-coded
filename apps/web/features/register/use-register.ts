"use client";
// View-model: state and actions for the register screen. No markup here.
import { useState } from "react";
import { RegisterRequest, User } from "@app/contracts";
import { post, ApiError } from "@/lib/api";

export type RegisterState =
  | { kind: "idle" } | { kind: "busy" }
  | { kind: "done"; name: string } | { kind: "error"; message: string };

export function useRegister() {
  const [state, setState] = useState<RegisterState>({ kind: "idle" });

  async function submit(form: FormData) {
    const parsed = RegisterRequest.safeParse(Object.fromEntries(form));
    if (!parsed.success) {
      return setState({ kind: "error", message: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(". ") });
    }
    setState({ kind: "busy" });
    try {
      const user = await post("/identity/register", parsed.data, User);
      setState({ kind: "done", name: user.name });
    } catch (e) {
      setState({ kind: "error", message: e instanceof ApiError ? e.message : "Something went wrong." });
    }
  }

  return { state, submit };
}

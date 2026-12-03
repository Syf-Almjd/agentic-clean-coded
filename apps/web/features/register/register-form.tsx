"use client";
// View: markup only. Reads state from the view-model and forwards events to it.
import type { FormEvent } from "react";
import { useRegister } from "./use-register";

const field = { display: "block", width: "100%", padding: 8, marginTop: 4, marginBottom: 16, boxSizing: "border-box" } as const;

export function RegisterForm() {
  const { state, submit } = useRegister();
  const onSubmit = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); void submit(new FormData(e.currentTarget)); };

  return (
    <>
      <form onSubmit={onSubmit} noValidate>
        <label>Name<input name="name" autoComplete="name" style={field} /></label>
        <label>Email<input name="email" type="email" autoComplete="email" style={field} /></label>
        <label>Password<input name="password" type="password" autoComplete="new-password" style={field} /></label>
        <button type="submit" disabled={state.kind === "busy"} style={{ padding: "8px 16px" }}>Create account</button>
      </form>
      {state.kind === "done" && <p role="status">Welcome, {state.name}. Check your email.</p>}
      {state.kind === "error" && <p role="alert" style={{ color: "#b00020" }}>{state.message}</p>}
    </>
  );
}

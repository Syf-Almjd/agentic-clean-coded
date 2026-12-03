"use client";
import { useState, type FormEvent } from "react";
import { RegisterRequest, User, ErrorBody } from "@app/contracts";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";
const field = { display: "block", width: "100%", padding: 8, marginTop: 4, marginBottom: 16, boxSizing: "border-box" } as const;

export default function RegisterPage() {
  const [result, setResult] = useState<{ ok: true; name: string } | { ok: false; message: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const parsed = RegisterRequest.safeParse(Object.fromEntries(new FormData(e.currentTarget)));
    if (!parsed.success) {
      return setResult({ ok: false, message: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(". ") });
    }
    setBusy(true);
    try {
      const res = await fetch(`${API}/identity/register`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(parsed.data) });
      const json = await res.json();
      if (res.ok) setResult({ ok: true, name: User.parse(json).name });
      else setResult({ ok: false, message: ErrorBody.safeParse(json).data?.error.message ?? `Request failed (${res.status})` });
    } catch {
      setResult({ ok: false, message: "Can't reach the server. Try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <main>
      <h1>Create account</h1>
      <form onSubmit={onSubmit} noValidate>
        <label>Name<input name="name" autoComplete="name" style={field} /></label>
        <label>Email<input name="email" type="email" autoComplete="email" style={field} /></label>
        <label>Password<input name="password" type="password" autoComplete="new-password" style={field} /></label>
        <button type="submit" disabled={busy} style={{ padding: "8px 16px" }}>Create account</button>
      </form>
      {result?.ok && <p role="status">Welcome, {result.name}. Check your email.</p>}
      {result && !result.ok && <p role="alert" style={{ color: "#b00020" }}>{result.message}</p>}
    </main>
  );
}

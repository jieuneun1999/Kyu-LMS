"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, Field } from "@/components/client";
import { sanitizeNext } from "@/server/next-url";

export function LoginForm({ next, defaultEmail }: { next: string; defaultEmail: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form
      style={{ display: "flex", flexDirection: "column", gap: 14 }}
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setBusy(true);
        setError(null);
        const r = await api<{ role: "teacher" | "student" }>("POST", "/api/auth/login", { email: f.get("email"), password: f.get("password") });
        setBusy(false);
        if (!r.ok) { setError(r.message); return; }
        const safeNext = sanitizeNext(next);
        router.push(safeNext || (r.data.role === "teacher" ? "/teacher" : "/student"));
        router.refresh();
      }}
    >
      {error && <div className="form-err" role="alert">{error}</div>}
      <Field id="email" label="Email">
        <input id="email" name="email" type="email" className="input" autoComplete="username" required defaultValue={defaultEmail} />
      </Field>
      <Field id="password" label="Password">
        <input id="password" name="password" type="password" className="input" autoComplete="current-password" required autoFocus={!!defaultEmail} />
      </Field>
      <button className="btn btn-primary btn-block" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, Field } from "@/components/client";
import { sanitizeNext } from "@/server/next-url";

export function RegisterForm({ next, defaultEmail }: { next: string; defaultEmail: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  return (
    <form
      style={{ display: "flex", flexDirection: "column", gap: 14 }}
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const joinCode = String(f.get("joinCode") ?? "").trim().toUpperCase();
        setBusy(true);
        setError(null);
        setFields({});
        const r = await api<{ role: "student"; enrolledCourseCount: number }>("POST", "/api/auth/register", {
          displayName: f.get("displayName"),
          email: f.get("email"),
          password: f.get("password"),
          ...(joinCode ? { joinCode } : {}),
        });
        setBusy(false);
        if (!r.ok) {
          setError(r.message);
          setFields(r.fields ?? {});
          return;
        }
        const safeNext = sanitizeNext(next);
        router.push(safeNext || "/student/classes");
        router.refresh();
      }}
    >
      {error && <div className="form-err" role="alert">{error}</div>}
      <Field id="displayName" label="Full name" error={fields.displayName}>
        <input
          id="displayName"
          name="displayName"
          type="text"
          className={`input${fields.displayName ? " bad" : ""}`}
          autoComplete="name"
          maxLength={120}
          required
          autoFocus={!defaultEmail}
        />
      </Field>
      <Field id="email" label="Email" error={fields.email}>
        <input
          id="email"
          name="email"
          type="email"
          className={`input${fields.email ? " bad" : ""}`}
          autoComplete="email"
          required
          defaultValue={defaultEmail}
        />
      </Field>
      <Field id="password" label="Password" hint="8–128 characters" error={fields.password}>
        <input
          id="password"
          name="password"
          type="password"
          className={`input${fields.password ? " bad" : ""}`}
          autoComplete="new-password"
          minLength={8}
          maxLength={128}
          required
          autoFocus={!!defaultEmail}
        />
      </Field>
      <Field id="joinCode" label="Class join code" optional hint="6-character code from your teacher, or join later" error={fields.joinCode}>
        <input
          id="joinCode"
          name="joinCode"
          type="text"
          className={`input${fields.joinCode ? " bad" : ""}`}
          autoComplete="off"
          maxLength={6}
          placeholder="ABC123"
        />
      </Field>
      <button className="btn btn-primary btn-block" disabled={busy}>
        {busy ? "Creating account…" : "Create student account"}
      </button>
    </form>
  );
}

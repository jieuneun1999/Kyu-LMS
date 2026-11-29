"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api, Field } from "@/components/client";
import { isConnectFlow, PREFILL_EMAIL_KEY, sanitizeNext, withNext } from "@/server/next-url";

type Problem = { kind: "code" | "email" | "other"; message: string };

export function RegisterForm({ next, defaultEmail }: { next: string; defaultEmail: string }) {
  const router = useRouter();
  const connect = isConnectFlow(next);
  const formRef = useRef<HTMLFormElement>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function create(skipCode: boolean) {
    const form = formRef.current;
    if (!form || !form.reportValidity()) return;
    const f = new FormData(form);
    const joinCode = skipCode ? "" : String(f.get("joinCode") ?? "").trim().toUpperCase();
    setBusy(true);
    setProblem(null);
    setFields({});
    const r = await api<{ role: "student"; enrolledCourseCount: number }>("POST", "/api/auth/register", {
      displayName: f.get("displayName"),
      email: f.get("email"),
      password: f.get("password"),
      ...(joinCode ? { joinCode } : {}),
    });
    if (!r.ok) {
      setBusy(false);
      const fieldErrors = r.fields ?? {};
      setFields(fieldErrors);
      setProblem({ kind: fieldErrors.joinCode ? "code" : r.status === 409 ? "email" : "other", message: r.message });
      return;
    }
    router.push(sanitizeNext(next) || "/student/classes");
    router.refresh();
  }

  function signInInstead() {
    try {
      const email = String(new FormData(formRef.current!).get("email") ?? "").trim();
      if (email) sessionStorage.setItem(PREFILL_EMAIL_KEY, email);
    } catch {}
    router.push(withNext("/login", next));
  }

  return (
    <form ref={formRef} style={{ display: "flex", flexDirection: "column", gap: 14 }} onSubmit={(e) => { e.preventDefault(); void create(false); }}>
      {problem?.kind === "email" && (
        <div className="form-err" role="alert" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <span>That email already has a Simulated Microsoft Teams account. Sign in to it instead.</span>
          <button type="button" className="btn" style={{ alignSelf: "flex-start" }} onClick={signInInstead}>Sign in instead</button>
        </div>
      )}
      {problem?.kind === "other" && <div className="form-err" role="alert">{problem.message}</div>}
      <Field id="displayName" label="Full name" error={fields.displayName}>
        <input id="displayName" name="displayName" type="text" className={`input${fields.displayName ? " bad" : ""}`}
          autoComplete="name" maxLength={120} required autoFocus={!defaultEmail} />
      </Field>
      <Field id="email" label="Email" error={problem?.kind === "email" ? undefined : fields.email}>
        <input id="email" name="email" type="email" className={`input${fields.email ? " bad" : ""}`} autoComplete="email" required defaultValue={defaultEmail} />
      </Field>
      <Field id="password" label="Password" hint="8–128 characters" error={fields.password}>
        <input id="password" name="password" type="password" className={`input${fields.password ? " bad" : ""}`}
          autoComplete="new-password" minLength={8} maxLength={128} required autoFocus={!!defaultEmail} />
      </Field>
      <Field id="joinCode" label="Class code" optional hint="6-character code from your instructor, or join later" error={fields.joinCode ? problem?.message : undefined}>
        <input id="joinCode" name="joinCode" type="text" className={`input${fields.joinCode ? " bad" : ""}`} autoComplete="off"
          autoCapitalize="characters" spellCheck={false} maxLength={6} placeholder="ABC123" aria-invalid={!!fields.joinCode} />
      </Field>
      <button className="btn btn-primary btn-block" disabled={busy}>
        {busy ? "Creating account…" : connect ? "Create account and connect" : "Create student account"}
      </button>
      {problem?.kind === "code" && (
        <button type="button" className="btn btn-block" disabled={busy} onClick={() => void create(true)}>
          Create account without joining a class
        </button>
      )}
    </form>
  );
}

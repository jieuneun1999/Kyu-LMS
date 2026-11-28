"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api, Field } from "@/components/client";
import { isConnectFlow, PREFILL_EMAIL_KEY, sanitizeNext } from "@/server/next-url";

type LoginResult = {
  role: "teacher" | "student";
  enrollment?: { status: "joined" | "already_enrolled"; courseTitle: string } | { status: "invalid_code" | "rate_limited"; message: string };
};

export function LoginForm({ next, defaultEmail }: { next: string; defaultEmail: string }) {
  const router = useRouter();
  const connect = isConnectFlow(next);
  const emailRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [codeProblem, setCodeProblem] = useState<{ message: string; code: string } | null>(null);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(PREFILL_EMAIL_KEY);
      sessionStorage.removeItem(PREFILL_EMAIL_KEY);
      if (saved && emailRef.current && !emailRef.current.value) emailRef.current.value = saved;
    } catch {}
  }, []);

  function proceed(role: LoginResult["role"]) {
    const safeNext = sanitizeNext(next);
    router.push(safeNext || (role === "teacher" ? "/teacher" : "/student"));
    router.refresh();
  }

  if (codeProblem) {
    return <CodeRecovery problem={codeProblem} onDone={() => proceed("student")} />;
  }

  return (
    <form
      style={{ display: "flex", flexDirection: "column", gap: 14 }}
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const joinCode = String(f.get("joinCode") ?? "").trim().toUpperCase();
        setBusy(true);
        setError(null);
        const r = await api<LoginResult>("POST", "/api/auth/login", {
          email: f.get("email"), password: f.get("password"), ...(joinCode ? { joinCode } : {}),
        });
        if (!r.ok) { setBusy(false); setError(r.message); return; }
        const enrollment = r.data.enrollment;
        if (enrollment && (enrollment.status === "invalid_code" || enrollment.status === "rate_limited")) {
          setBusy(false);
          setCodeProblem({ message: enrollment.message, code: joinCode });
          return;
        }
        proceed(r.data.role);
      }}
    >
      {error && <div className="form-err" role="alert">{error}</div>}
      <Field id="email" label="Email">
        <input ref={emailRef} id="email" name="email" type="email" className="input" autoComplete="username" required defaultValue={defaultEmail} />
      </Field>
      <Field id="password" label="Password">
        <input id="password" name="password" type="password" className="input" autoComplete="current-password" required autoFocus={!!defaultEmail} />
      </Field>
      {connect && (
        <Field id="joinCode" label="Class code" optional hint="From your instructor. Leave blank to keep your current classes.">
          <input id="joinCode" name="joinCode" type="text" className="input" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={6} placeholder="ABC123" />
        </Field>
      )}
      <button className="btn btn-primary btn-block" disabled={busy}>
        {busy ? "Signing in…" : connect ? "Sign in and connect" : "Sign in"}
      </button>
    </form>
  );
}

/** Shown after a valid sign-in whose class code failed. The session stays; the student fixes the code or joins later. */
function CodeRecovery({ problem, onDone }: { problem: { message: string; code: string }; onDone: () => void }) {
  const [error, setError] = useState(problem.message);
  const [busy, setBusy] = useState(false);
  return (
    <form
      style={{ display: "flex", flexDirection: "column", gap: 14 }}
      onSubmit={async (e) => {
        e.preventDefault();
        const joinCode = String(new FormData(e.currentTarget).get("joinCode") ?? "").trim().toUpperCase();
        setBusy(true);
        const r = await api<{ alreadyEnrolled: boolean }>("POST", "/api/v1/student/enrollments", { joinCode });
        if (!r.ok) { setBusy(false); setError(r.message); return; }
        onDone();
      }}
    >
      <div className="note" role="status">You are signed in. The class code did not work, so no class was joined.</div>
      <Field id="joinCode" label="Class code" error={error}>
        <input id="joinCode" name="joinCode" type="text" className="input bad" autoComplete="off" autoCapitalize="characters" spellCheck={false}
          maxLength={6} required defaultValue={problem.code} autoFocus aria-invalid="true" />
      </Field>
      <button className="btn btn-primary btn-block" disabled={busy}>{busy ? "Joining…" : "Join class and continue"}</button>
      <button type="button" className="btn btn-block" disabled={busy} onClick={onDone}>Continue without joining</button>
    </form>
  );
}

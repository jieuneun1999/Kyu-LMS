"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { SoftArrowRightIcon, SoftLockIcon, SoftMailIcon } from "@/components/atoms";
import { useKyuStage } from "@/components/auth/auth-frame";
import { signIn, register, recoverPassword, updatePassword, resendConfirmation } from "@/server/auth/actions";
import type { AuthFormState } from "@/lib/auth/validation";

const actions = { "sign-in": signIn, register, recovery: recoverPassword, "update-password": updatePassword };
const labels = { "sign-in": "Sign in", register: "Create account", recovery: "Send recovery link", "update-password": "Save new password" };

const label = "block text-[12px] font-semibold text-ink";
const field = "mt-1.5 flex h-12 items-center gap-2.5 rounded-[14px] border border-hairline bg-canvas/50 px-3.5 transition-[border-color,background-color,box-shadow] duration-150 focus-within:border-primary focus-within:bg-surface focus-within:shadow-[0_0_0_4px_color-mix(in_srgb,var(--color-primary)_14%,transparent)]";
const input = "min-w-0 flex-1 bg-transparent text-[15px] text-ink placeholder:text-faint focus:outline-hidden";
const delay = (seconds: number) => ({ "--d": seconds + "s" }) as React.CSSProperties;

export function AuthForm({ mode, next = "/home", notice }: { mode: keyof typeof actions; next?: string; notice?: string }) {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(actions[mode], { status: "idle" });
  const confirmationEmail = state.status === "error" ? state.unconfirmedEmail
    : state.status === "success" ? state.confirmationEmail : undefined;
  const [reveal, setReveal] = useState(false);
  const kyu = useKyuStage();
  const typingTimer = useRef(0);
  const wasPending = useRef(false);
  const hasPassword = mode !== "recovery";
  const hasEmail = mode !== "update-password";
  const newPassword = mode === "register" || mode === "update-password";

  // Kyu files the classes while sign-in runs, and wobbles if the server says no.
  useEffect(() => {
    if (pending) {
      wasPending.current = true;
      if (mode === "sign-in") {
        const email = (document.getElementById("email") as HTMLInputElement | null)?.value ?? "";
        const first = email.split("@")[0].split(/[._-]/)[0];
        kyu.submitting(true, first ? first.charAt(0).toUpperCase() + first.slice(1) : undefined);
      } else kyu.pose("laptop", { force: true });
      return;
    }
    if (!wasPending.current) return;
    wasPending.current = false;
    if (mode === "sign-in") kyu.submitting(false);
    if (state.status === "error") {
      kyu.shake();
      kyu.pose("surprised", { force: true, hold: 1000 });
      kyu.say("uh oh…", 1300);
    } else if (state.status === "success") {
      kyu.pose("cheer", { force: true, hold: 1600 });
      kyu.say("sent!", 1300);
    }
  }, [pending, state, mode, kyu]);

  const settle = () => window.setTimeout(() => {
    if (!(document.activeElement instanceof HTMLInputElement)) kyu.pose(null);
  }, 80);
  const reading = () => kyu.pose("reading");
  const typing = () => {
    kyu.pose("laptop");
    kyu.nudge();
    window.clearTimeout(typingTimer.current);
    typingTimer.current = window.setTimeout(() => kyu.pose("reading"), 1200);
  };
  const guardPassword = (shown: boolean) => {
    kyu.pose(shown ? "thinking" : "shy", { force: true });
    kyu.say(shown ? "oh?" : "not peeking!", 1200);
  };

  return (
    <>
      <form action={action} className="space-y-4" aria-busy={pending}>
        <input type="hidden" name="next" value={next} />
        {mode === "register" && (
          <>
            <div className="kyu-reveal" style={delay(0.05)}>
              <label htmlFor="full_name" className={label}>Full name</label>
              <div className={field}>
                <input id="full_name" name="full_name" required maxLength={100} autoComplete="name" className={input} onFocus={reading} onInput={typing} onBlur={settle} />
              </div>
            </div>
            <div className="kyu-reveal" style={delay(0.08)}>
              <label htmlFor="signup_intent" className={label}>Account type</label>
              <select id="signup_intent" name="signup_intent" defaultValue="student" aria-describedby="signup-intent-help" className="mt-1.5 h-12 w-full rounded-[14px] border border-hairline bg-surface px-3.5 text-[15px] text-ink focus-visible:outline-2 focus-visible:outline-primary">
                <option value="student">Student</option>
                <option value="teacher">Teacher</option>
              </select>
              <p id="signup-intent-help" className="mt-1.5 text-[12px] text-muted">Teaching opens after your course access is verified.</p>
            </div>
          </>
        )}
        {hasEmail && (
          <div className="kyu-reveal" style={delay(0.1)}>
            <label htmlFor="email" className={label}>School email</label>
            <div className={field}>
              <SoftMailIcon className="h-4 w-4 shrink-0 text-faint" />
              <input id="email" name="email" type="email" required maxLength={254} autoComplete="email" className={input} placeholder="you@qcu.edu.ph" onFocus={reading} onInput={typing} onBlur={settle} />
            </div>
          </div>
        )}
        {hasPassword && (
          <div className="kyu-reveal" style={delay(0.15)}>
            <div className="flex items-baseline justify-between">
              <label htmlFor="password" className={label}>{newPassword ? "New password" : "Password"}</label>
              {mode === "sign-in" && <Link href="/forgot-password" className="text-[12px] font-medium text-link hover:underline">Forgot password?</Link>}
            </div>
            <div className={field}>
              <SoftLockIcon className="h-4 w-4 shrink-0 text-faint" />
              <input id="password" name="password" type={reveal ? "text" : "password"} required minLength={newPassword ? 12 : 1} maxLength={128} autoComplete={newPassword ? "new-password" : "current-password"} aria-describedby={newPassword ? "password-help" : undefined} className={input} onFocus={() => guardPassword(reveal)} onInput={() => kyu.nudge()} onBlur={settle} />
              <button type="button" aria-pressed={reveal} aria-controls="password"
                onClick={() => { const shown = !reveal; setReveal(shown); guardPassword(shown); document.getElementById("password")?.focus(); }}
                className="-mr-1.5 shrink-0 cursor-pointer rounded-lg px-2 py-1 text-[12px] font-semibold text-muted transition-colors hover:bg-canvas hover:text-ink focus-visible:outline-2 focus-visible:outline-primary">
                {reveal ? "Hide" : "Show"}
              </button>
            </div>
            {newPassword && <p id="password-help" className="mt-1.5 text-[12px] text-muted">Use 12 to 128 characters.</p>}
          </div>
        )}
        {notice && state.status === "idle" && <p role="status" className="text-[13px] text-muted">{notice}</p>}
        {state.status !== "idle" && (
          <p role={state.status === "error" ? "alert" : "status"} className={state.status === "error" ? "rounded-xl bg-danger/8 px-3 py-2 text-[13px] text-danger" : "text-[13px] text-muted"}>{state.message}</p>
        )}
        <button type="submit" disabled={pending} style={delay(0.2)} className="kyu-reveal group flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-[14px] bg-primary text-[15px] font-semibold text-primary-text shadow-[0_10px_20px_-12px_var(--color-primary)] transition-[background-color,transform] duration-150 hover:bg-primary-hover active:scale-[0.985] disabled:cursor-wait disabled:opacity-70">
          <span>{pending ? (mode === "sign-in" ? "Signing you in…" : "Please wait…") : labels[mode]}</span>
          <SoftArrowRightIcon className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" />
        </button>
      </form>
      {confirmationEmail && <ConfirmationResend key={confirmationEmail} email={confirmationEmail} disabled={pending} />}
      <p className="kyu-reveal mt-5 border-t border-hairline pt-4 text-center text-[13px] text-muted" style={delay(0.25)}>
        {mode === "sign-in"
          ? <>New to Kyu? <Link href="/register" className="font-semibold text-link hover:underline">Create an account</Link></>
          : <Link href="/sign-in" className="font-semibold text-link hover:underline">Back to sign in</Link>}
      </p>
    </>
  );
}


function ConfirmationResend({ email, disabled }: { email: string; disabled: boolean }) {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(resendConfirmation, { status: "idle" });
  return (
    <form action={action} className="mt-3 space-y-2" aria-busy={pending}>
      <input type="hidden" name="email" value={email} />
      <button type="submit" disabled={disabled || pending} className="rounded-lg px-1 py-2 text-[13px] font-semibold text-link hover:underline disabled:opacity-60">
        {pending ? "Requesting confirmation…" : "Resend confirmation email"}
      </button>
      {state.status !== "idle" && <p role={state.status === "error" ? "alert" : "status"} className={state.status === "error" ? "text-[13px] text-danger" : "text-[13px] text-muted"}>{state.message}</p>}
    </form>
  );
}

"use client";

import { useActionState } from "react";
import Link from "next/link";
import { SoftArrowRightIcon, SoftLockIcon, SoftMailIcon } from "@/components/atoms";
import { signIn, register, recoverPassword, updatePassword } from "@/server/auth/actions";
import type { AuthFormState } from "@/lib/auth/validation";

const actions = { "sign-in": signIn, register, recovery: recoverPassword, "update-password": updatePassword };
const labels = { "sign-in": "Sign In to Hub", register: "Create student account", recovery: "Send recovery link", "update-password": "Save new password" };

export function AuthForm({ mode, next = "/home", notice }: { mode: keyof typeof actions; next?: string; notice?: string }) {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(actions[mode], { status: "idle" });
  const hasPassword = mode !== "recovery";
  const hasEmail = mode !== "update-password";
  const newPassword = mode === "register" || mode === "update-password";
  return (
    <>
      <form action={action} className="space-y-3.5 text-xs" aria-busy={pending}>
        <input type="hidden" name="next" value={next} />
        {mode === "register" && (
          <div>
            <label htmlFor="full_name" className="block font-semibold uppercase tracking-wider text-muted text-[10px]">Full name</label>
            <div className="mt-1 flex items-center gap-2 rounded-lg border border-hairline bg-canvas/40 px-3 py-2 focus-within:border-[#265dad] focus-within:bg-surface">
              <input id="full_name" name="full_name" required maxLength={100} autoComplete="name" className="w-full bg-transparent text-ink placeholder:text-faint focus:outline-hidden" />
            </div>
          </div>
        )}
        {hasEmail && (
          <div>
            <label htmlFor="email" className="block font-semibold uppercase tracking-wider text-muted text-[10px]">Student Email</label>
            <div className="mt-1 flex items-center gap-2 rounded-lg border border-hairline bg-canvas/40 px-3 py-2 focus-within:border-[#265dad] focus-within:bg-surface">
              <SoftMailIcon className="h-4 w-4 text-faint" />
              <input id="email" name="email" type="email" required maxLength={254} autoComplete="email" className="min-w-0 flex-1 bg-transparent text-ink placeholder:text-faint focus:outline-hidden" placeholder="student@qcu.edu.ph" />
            </div>
          </div>
        )}
        {hasPassword && (
          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="password" className="block font-semibold uppercase tracking-wider text-muted text-[10px]">{newPassword ? "New password" : "Password"}</label>
              {mode === "sign-in" && <Link href="/forgot-password" className="text-[10px] text-[#265dad] hover:underline">Forgot?</Link>}
            </div>
            <div className="mt-1 flex items-center gap-2 rounded-lg border border-hairline bg-canvas/40 px-3 py-2 focus-within:border-[#265dad] focus-within:bg-surface">
              <SoftLockIcon className="h-4 w-4 text-faint" />
              <input id="password" name="password" type="password" required minLength={newPassword ? 12 : 1} maxLength={128} autoComplete={newPassword ? "new-password" : "current-password"} aria-describedby={newPassword ? "password-help" : undefined} className="min-w-0 flex-1 bg-transparent text-ink placeholder:text-faint focus:outline-hidden" />
            </div>
            {newPassword && <p id="password-help" className="mt-1 text-[11px] text-muted">Use 12 to 128 characters.</p>}
          </div>
        )}
        {notice && state.status === "idle" && <p role="status" className="text-xs text-muted">{notice}</p>}
        {state.status !== "idle" && <p role={state.status === "error" ? "alert" : "status"} className={state.status === "error" ? "text-xs text-red-700" : "text-xs text-muted"}>{state.message}</p>}
        <button type="submit" disabled={pending} className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#265dad] py-2.5 font-semibold text-white transition-colors hover:bg-[#1e4a8a] disabled:opacity-60 cursor-pointer">
          <span>{pending ? "Please wait..." : labels[mode]}</span>
          <SoftArrowRightIcon className="h-4 w-4" />
        </button>
      </form>
      <div className="pt-2 text-center text-[11px] text-faint border-t border-hairline">
        {mode === "sign-in" ? <><span>First time using the Hub? </span><Link href="/register" className="font-medium text-[#265dad] hover:underline">Create student account</Link></> : <Link href="/sign-in" className="font-medium text-[#265dad] hover:underline">Back to sign in</Link>}
      </div>
    </>
  );
}

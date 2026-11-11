"use client";

import { useActionState } from "react";
import { signOut } from "@/server/auth/actions";
import type { AuthFormState } from "@/lib/auth/validation";

export function SignOutButton() {
  const [state, action, pending] = useActionState<AuthFormState>(signOut, { status: "idle" });
  return (
    <form action={action} className="space-y-2">
      <button disabled={pending} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-gray-900 hover:bg-slate-50 disabled:opacity-60">{pending ? "Signing out..." : "Sign out"}</button>
      {state.status === "error" && <p role="alert" className="text-xs text-red-700">{state.message}</p>}
    </form>
  );
}

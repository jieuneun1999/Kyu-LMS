"use client";

import { useActionState } from "react";
import { signOut } from "@/server/auth/actions";
import type { AuthFormState } from "@/lib/auth/validation";
import { cn } from "@/lib/utils";

type SignOutButtonProps = {
  className?: string;
};

export function SignOutButton({ className }: SignOutButtonProps) {
  const [state, action, pending] = useActionState<AuthFormState>(signOut, { status: "idle" });
  return (
    <form action={action} className="space-y-2">
      <button
        type="submit"
        disabled={pending}
        className={cn(
          "min-h-[38px] rounded-xl border border-border bg-surface px-4 py-2 text-xs font-semibold text-textPrimary hover:bg-hover hover:border-danger/40 hover:text-danger transition-colors disabled:opacity-60 cursor-pointer",
          className
        )}
      >
        {pending ? "Signing out..." : "Sign out"}
      </button>
      {state.status === "error" && (
        <p role="alert" className="text-xs text-danger">
          {state.message}
        </p>
      )}
    </form>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SoftArrowRightIcon, SoftLockIcon, SoftMailIcon } from "@/components/atoms";
import { DEMO_WORKSPACE_LABEL, DEMO_STUDENT } from "@/lib/constants";

export default function SignInPage() {
  const router = useRouter();
  const [email, setEmail] = useState<string>(DEMO_STUDENT.email);
  const [password, setPassword] = useState("••••••••••••");

  const handleSignIn = (e: React.FormEvent) => {
    e.preventDefault();
    router.push("/home");
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas p-4 text-ink antialiased">
      <div className="w-full max-w-sm space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-[#265dad] text-base font-bold text-white shadow-xs">
            Q
          </div>
          <h1 className="text-xl font-bold tracking-tight text-ink">
            QCU Academic Hub
          </h1>
          <p className="text-xs text-muted">
            Sign in to your student academic workspace
          </p>
          <div className="inline-block rounded bg-surface px-2 py-0.5 text-[10px] text-faint border border-hairline">
            {DEMO_WORKSPACE_LABEL}
          </div>
        </div>

        {/* Sign In Card */}
        <div className="rounded-xl border border-hairline bg-surface p-6 shadow-xs space-y-4">
          <form onSubmit={handleSignIn} className="space-y-3.5 text-xs">
            <div>
              <label className="block font-semibold uppercase tracking-wider text-muted text-[10px]">
                Student Email
              </label>
              <div className="mt-1 flex items-center gap-2 rounded-lg border border-hairline bg-canvas/40 px-3 py-2 focus-within:border-[#265dad] focus-within:bg-surface">
                <SoftMailIcon className="h-4 w-4 text-faint" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="flex-1 bg-transparent text-ink placeholder:text-faint focus:outline-hidden"
                  placeholder="student@qcu.edu.ph"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="block font-semibold uppercase tracking-wider text-muted text-[10px]">
                  Password
                </label>
                <a
                  href="#"
                  className="text-[10px] text-[#265dad] hover:underline"
                >
                  Forgot?
                </a>
              </div>
              <div className="mt-1 flex items-center gap-2 rounded-lg border border-hairline bg-canvas/40 px-3 py-2 focus-within:border-[#265dad] focus-within:bg-surface">
                <SoftLockIcon className="h-4 w-4 text-faint" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="flex-1 bg-transparent text-ink placeholder:text-faint focus:outline-hidden"
                />
              </div>
            </div>

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#265dad] py-2.5 font-semibold text-white transition-colors hover:bg-[#1e4a8a] cursor-pointer"
            >
              <span>Sign In to Hub</span>
              <SoftArrowRightIcon className="h-4 w-4" />
            </button>
          </form>

          <div className="pt-2 text-center text-[11px] text-faint border-t border-hairline">
            <span>First time using the Hub? </span>
            <Link href="/connect" className="font-medium text-[#265dad] hover:underline">
              Connect external LMS sources
            </Link>
          </div>
        </div>

        <p className="text-center text-[10px] text-faint leading-normal">
          Institutional access is governed by Quezon City University student
          data privacy guidelines.
        </p>
      </div>
    </div>
  );
}

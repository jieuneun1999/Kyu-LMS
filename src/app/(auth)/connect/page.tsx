"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  SoftArrowRightIcon,
  SoftShieldCheckIcon,
  SoftAlertCircleIcon,
} from "@/components/atoms";
import { GoogleConnectionCard } from "@/components/molecules/google-connection-card";
import { useStudent } from "@/components/auth/student-provider";

export default function ConnectSourcesPage() {
  const student = useStudent();
  const router = useRouter();

  const handleFinish = () => {
    router.push("/home");
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas p-4 text-ink antialiased">
      <div className="w-full max-w-lg space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-base font-bold text-primary-text shadow-xs">
            Q
          </div>
          <h1 className="text-xl font-bold tracking-tight text-ink">
            Connect Academic Sources
          </h1>
          <p className="text-xs text-muted max-w-sm mx-auto">
            Connect Google Classroom to retrieve your enrolled courses and published coursework. You can also continue with personal tasks.
          </p>
          <div className="inline-block rounded bg-surface px-2 py-0.5 text-[10px] text-faint border border-hairline">
            Read-only Classroom pilot
          </div>
        </div>

        {/* Source Cards */}
        <div className="space-y-3 text-xs">
          <GoogleConnectionCard key={student.id} />

          {/* Microsoft Teams Card */}
          <div className="rounded-xl border border-hairline bg-surface p-4 space-y-3">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-sm font-semibold text-ink">
                  Microsoft Teams for Education
                </h3>
                <p className="text-muted text-xs mt-0.5">
                  Teams integration is unavailable in this pilot.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-md bg-warning-bg px-2 py-0.5 text-[11px] font-medium text-warning">
                <SoftAlertCircleIcon className="h-3 w-3" />
                Not connected
              </span>
            </div>
            <div className="text-[11px] text-faint">
              Hub account: {student.email} · Future connection requires QCU Entra IT admin consent
            </div>
          </div>
        </div>

        {/* Privacy Note */}
        <div className="rounded-lg border border-hairline bg-surface p-3.5 text-xs text-muted flex items-start gap-2.5">
          <SoftShieldCheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-link" />
          <p className="text-[11px] leading-relaxed">
            Kyu requests read-only access to your courses and coursework. Your Kyu sign-in and Google account connection are separate.
          </p>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between pt-2">
          <Link
            href="/home"
            className="text-xs text-muted hover:text-ink hover:underline"
          >
            Continue with personal tasks
          </Link>

          <button
            type="button"
            onClick={handleFinish}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2.5 text-xs font-semibold text-primary-text transition-colors hover:bg-primary-hover cursor-pointer"
          >
            <span>Continue to Dashboard</span>
            <SoftArrowRightIcon className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

import Link from "next/link";
import { KyuMascot } from "@/components/mascot/kyu-mascot";

export default function NotFound() {
  return (
    <main className="grid h-dvh place-items-center overflow-y-auto bg-canvas px-4 text-ink">
      <div className="flex max-w-sm flex-col items-center gap-3 text-center">
        <KyuMascot pose="thinking" size={148} priority />
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-faint">404</p>
        <h1 className="text-2xl font-extrabold tracking-[-0.03em]">Kyu can&apos;t find that page.</h1>
        <p className="text-sm text-muted">It may have moved, or the link is out of date.</p>
        <Link href="/home" className="mt-2 inline-flex h-11 items-center rounded-[14px] bg-primary px-5 text-sm font-semibold text-primary-text transition-colors hover:bg-primary-hover">Back to Home</Link>
      </div>
    </main>
  );
}

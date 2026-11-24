export function AuthFrame({ title = "QCU Academic Hub", description, children }: { title?: string; description: string; children: React.ReactNode }) {
  return (
    <div className="h-dvh overflow-y-auto flex flex-col items-center bg-canvas px-4 py-8 text-ink antialiased">
      <div className="my-auto w-full max-w-sm space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-base font-bold text-primary-text shadow-xs">Q</div>
          <h1 className="text-xl font-bold tracking-tight text-ink">{title}</h1>
          <p className="text-xs text-muted">{description}</p>
          <div className="inline-block rounded bg-surface px-2 py-0.5 text-[10px] text-faint border border-hairline">Development workspace</div>
        </div>
        <div className="rounded-xl border border-hairline bg-surface p-6 shadow-xs space-y-4">{children}</div>
        <p className="text-center text-[10px] text-faint leading-normal">Institutional access is governed by Quezon City University student data privacy guidelines.</p>
      </div>
    </div>
  );
}

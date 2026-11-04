import { Suspense } from "react";
import { AppShell } from "@/components/organisms/app-shell";

export default function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-canvas" />}>
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}

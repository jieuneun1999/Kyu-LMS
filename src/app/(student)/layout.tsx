import { Suspense } from "react";
import { AppShell } from "@/components/organisms/app-shell";
import { requireStudent } from "@/server/auth/identity";
import { StudentProvider } from "@/components/auth/student-provider";

export default async function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const student = await requireStudent();
  return (
    <Suspense fallback={<div className="min-h-screen bg-canvas" />}>
      <StudentProvider student={student}><AppShell>{children}</AppShell></StudentProvider>
    </Suspense>
  );
}

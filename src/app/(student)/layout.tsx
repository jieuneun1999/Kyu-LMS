import { Suspense } from "react";
import { AppShell } from "@/components/organisms/app-shell";
import { requireStudent } from "@/server/auth/identity";
import { StudentProvider } from "@/components/auth/student-provider";
import { AcademicDataBoundary } from "@/components/auth/academic-data-boundary";

export default async function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const student = await requireStudent();
  return (
    <Suspense fallback={<div className="min-h-screen bg-canvas" />}>
      <StudentProvider student={student} initialNow={new Date().toISOString()}><AcademicDataBoundary key={student.id} userId={student.id}><AppShell>{children}</AppShell></AcademicDataBoundary></StudentProvider>
    </Suspense>
  );
}

import { Suspense } from "react";
import { AppShell } from "@/components/organisms/app-shell";
import { requireStudent } from "@/server/auth/identity";
import { StudentProvider } from "@/components/auth/student-provider";
import { AcademicDataBoundary } from "@/components/auth/academic-data-boundary";
import { instructorCourses } from "@/server/lectures/repository";

export default async function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const student = await requireStudent();
  const canTeach = (await instructorCourses(student.id)).length > 0;
  return (
    <Suspense fallback={<div className="min-h-screen bg-canvas" />}>
      <StudentProvider student={student} initialNow={new Date().toISOString()} canTeach={canTeach}><AcademicDataBoundary key={student.id} userId={student.id}><AppShell canTeach={canTeach}>{children}</AppShell></AcademicDataBoundary></StudentProvider>
    </Suspense>
  );
}

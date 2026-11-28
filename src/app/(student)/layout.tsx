import { Suspense } from "react";
import { AppShell } from "@/components/organisms/app-shell";
import { requireStudent } from "@/server/auth/identity";
import { teacherWorkspaceAccess } from "@/server/auth/teacher";
import { StudentProvider } from "@/components/auth/student-provider";
import { AcademicDataBoundary } from "@/components/auth/academic-data-boundary";

export default async function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const student = await requireStudent();
  const { canTeach, hasStudentCourses } = await teacherWorkspaceAccess(student.id);
  return (
    <Suspense fallback={<div className="min-h-screen bg-canvas" />}>
      <StudentProvider student={student} initialNow={new Date().toISOString()} canTeach={canTeach} hasStudentCourses={hasStudentCourses}><AcademicDataBoundary key={student.id} userId={student.id}><AppShell canTeach={canTeach} hasStudentCourses={hasStudentCourses}>{children}</AppShell></AcademicDataBoundary></StudentProvider>
    </Suspense>
  );
}

import { redirect } from "next/navigation";
import { authenticatedStudent } from "@/server/auth/identity";
import { teacherWorkspaceAccess } from "@/server/auth/teacher";

export default async function RootPage() {
  const student = await authenticatedStudent();
  if (student) {
    const { canTeach, hasStudentCourses } = await teacherWorkspaceAccess(student.id);
    if (canTeach && (!hasStudentCourses || student.teachingRequested)) {
      redirect("/teacher");
    }
  }
  redirect("/home");
}

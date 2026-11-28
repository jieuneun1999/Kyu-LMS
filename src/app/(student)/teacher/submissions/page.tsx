import { redirect } from "next/navigation";
import { requireTeacher } from "@/server/auth/teacher";

export default async function TeacherSubmissionsPage() {
  await requireTeacher();
  redirect("/teacher/classes");
}

import { requireTeacher } from "@/server/auth/teacher";
import { TeacherClassesView } from "@/components/teaching/teacher-classes-view";

export default async function TeacherClassesPage() {
  await requireTeacher();
  return <TeacherClassesView />;
}

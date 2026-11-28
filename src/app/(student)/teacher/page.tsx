import { requireTeacher } from "@/server/auth/teacher";
import { TeacherHomeView } from "@/components/teaching/teacher-home-view";

export default async function TeacherHomePage() {
  await requireTeacher();
  return <TeacherHomeView />;
}

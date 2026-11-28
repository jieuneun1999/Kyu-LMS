import { requireTeacher } from "@/server/auth/teacher";
import { TeacherCalendarView } from "@/components/teaching/teacher-calendar-view";

export default async function TeacherCalendarPage() {
  await requireTeacher();
  return <TeacherCalendarView />;
}

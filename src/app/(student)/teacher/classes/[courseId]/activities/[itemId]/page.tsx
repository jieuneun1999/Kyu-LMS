import { requireTeacher } from "@/server/auth/teacher";
import { ActivitySubmissionsView } from "@/components/teaching/activity-submissions-view";

export default async function TeacherActivitySubmissionsPage({
  params,
}: {
  params: Promise<{ courseId: string; itemId: string }>;
}) {
  await requireTeacher();
  const { courseId, itemId } = await params;
  return <ActivitySubmissionsView courseId={courseId} itemId={itemId} />;
}

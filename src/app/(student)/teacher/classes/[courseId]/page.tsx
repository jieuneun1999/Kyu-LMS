import { Suspense } from "react";
import { requireTeacher } from "@/server/auth/teacher";
import { TeacherClassroomView } from "@/components/teaching/teacher-classroom-view";

export default async function TeacherClassroomPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  await requireTeacher();
  const { courseId } = await params;
  return (
    <Suspense fallback={<div className="p-8 text-xs text-textSecondary">Loading classroom…</div>}>
      <TeacherClassroomView courseId={courseId} />
    </Suspense>
  );
}

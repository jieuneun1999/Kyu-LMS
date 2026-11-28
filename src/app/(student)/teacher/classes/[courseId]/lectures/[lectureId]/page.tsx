import { requireTeacher } from "@/server/auth/teacher";
import { LectureCompanionView } from "@/components/lectures/lecture-companion-view";

interface TeacherLectureCompanionPageProps {
  params: Promise<{ courseId: string; lectureId: string }>;
}

export default async function TeacherLectureCompanionPage({
  params,
}: TeacherLectureCompanionPageProps) {
  await requireTeacher();
  const { courseId, lectureId } = await params;
  return (
    <LectureCompanionView
      courseId={courseId}
      lectureId={lectureId}
      courseBaseHref="/teacher/classes"
    />
  );
}

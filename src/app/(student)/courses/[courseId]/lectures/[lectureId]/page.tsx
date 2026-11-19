"use client";

import { use } from "react";
import { LectureCompanionView } from "@/components/lectures/lecture-companion-view";

interface LectureCompanionPageProps {
  params: Promise<{ courseId: string; lectureId: string }>;
}

export default function LectureCompanionPage({
  params,
}: LectureCompanionPageProps) {
  const { courseId, lectureId } = use(params);
  return <LectureCompanionView courseId={courseId} lectureId={lectureId} />;
}

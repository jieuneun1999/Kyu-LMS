import "server-only";
import { isUuid } from "@/features/personal-tasks/contract";

export function classroomPdfCourses() {
  return (process.env.KYU_GOOGLE_PDF_COURSE_IDS ?? "").split(",").map(id => id.trim()).filter(id => /^[0-9]{1,32}$/.test(id));
}

export function classroomPdfOwner(ownerId: string) {
  return isUuid(ownerId) && (process.env.KYU_GOOGLE_PDF_OWNER_IDS ?? "").split(",").some(id => id.trim() === ownerId);
}

export function classroomPdfAllowed(ownerId: string, courseId: string) {
  return classroomPdfOwner(ownerId) && classroomPdfCourses().includes(courseId);
}

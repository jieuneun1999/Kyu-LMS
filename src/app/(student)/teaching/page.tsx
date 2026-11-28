import { redirect } from "next/navigation";
import { requireTeacher } from "@/server/auth/teacher";

export default async function TeachingPage() {
  await requireTeacher();
  redirect("/teacher/classes");
}

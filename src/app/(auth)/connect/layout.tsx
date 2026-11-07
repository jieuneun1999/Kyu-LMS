import { StudentProvider } from "@/components/auth/student-provider";
import { requireStudent } from "@/server/auth/identity";

export default async function ConnectLayout({ children }: { children: React.ReactNode }) {
  const student = await requireStudent();
  return <StudentProvider student={student}>{children}</StudentProvider>;
}

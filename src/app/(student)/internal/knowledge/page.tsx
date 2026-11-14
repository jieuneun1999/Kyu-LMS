import { notFound } from "next/navigation";
import { authenticatedStudent } from "@/server/auth/identity";
import { isKnowledgeAdmin } from "@/server/ai/knowledge";
import { KnowledgePanel } from "./panel";

export default async function InternalKnowledgePage() {
  const student = await authenticatedStudent();
  if (!student || !isKnowledgeAdmin(student.id)) notFound();
  return <KnowledgePanel owner={student.id} />;
}

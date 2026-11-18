import { notFound } from "next/navigation";
import { PageContainer } from "@/components/layouts/page-container";
import { CoursePdfReader } from "@/components/organisms/course-pdf-reader";
import { isUuid } from "@/features/personal-tasks/contract";

export default async function SourcePage({ params, searchParams }: {
  params: Promise<{ itemId: string }>;
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const { itemId } = await params;
  const { page } = await searchParams;
  if (!isUuid(itemId) || typeof page !== "string" || !/^[1-9]\d{0,2}$/.test(page)) notFound();
  return (
    <PageContainer>
      <CoursePdfReader key={`${itemId}:${page}`} itemId={itemId} initialPage={Number(page)} />
    </PageContainer>
  );
}

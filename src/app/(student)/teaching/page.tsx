import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStudent } from "@/server/auth/identity";
import { instructorCourses } from "@/server/lectures/repository";

export default async function TeachingPage() {
  const account = await requireStudent();
  const courses = await instructorCourses(account.id);
  if (!courses.length) notFound();

  return (
    <section className="mx-auto max-w-5xl space-y-6 px-5 py-7 sm:px-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink">Teaching</h1>
        <p className="mt-1 text-sm text-muted">Manage lectures and Meet links for the courses you teach.</p>
      </div>
      <ul className="divide-y divide-hairline overflow-hidden rounded-xl border border-hairline bg-surface">
        {courses.map(course => (
          <li key={course.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-ink">{course.name}</h2>
              {course.code && <p className="mt-1 text-xs text-muted">{course.code}</p>}
            </div>
            <Link href={`/courses/${course.id}?tab=lectures`} className="rounded-lg border border-hairline px-3 py-2 text-xs font-semibold text-link hover:bg-hover focus-visible:outline-2 focus-visible:outline-primary">
              Manage lectures<span className="sr-only"> for {course.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

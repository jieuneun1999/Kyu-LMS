import Link from "next/link";
import { Shell } from "@/components/shell";
import { requireRole } from "@/server/session.ts";
import { listAnnouncements, listCourses } from "@/server/teacher.ts";
import { fmtDateTime } from "@/lib/format";
import { AnnouncementDrawerButton } from "../actions";

export default async function Announcements({ searchParams }: { searchParams: Promise<{ course?: string }> }) {
  const me = await requireRole("teacher", "/teacher/announcements");
  const courses = (await listCourses(me.id)).filter((c) => c.status === "active");
  const q = await searchParams;
  const course = courses.find((c) => c.id === q.course) ?? courses[0];
  const items = course ? await listAnnouncements(me.id, course.id) : [];
  return (
    <Shell person={me} active="announcements" crumbs={["Announcements", course?.code ?? ""]}>
      <div className="ph">
        <div><h1>Announcements</h1><p className="sub">Posted to enrolled students immediately.</p></div>
        {course && <div className="ph-a"><AnnouncementDrawerButton courseId={course.id} /></div>}
      </div>
      <nav className="tabs" aria-label="Class">
        {courses.map((c) => <Link key={c.id} href={`?course=${c.id}`} className={`tab${c.id === course?.id ? " on" : ""}`} style={{ textDecoration: "none" }}>{c.code}</Link>)}
      </nav>
      <div className="stack">
        {items.map((n) => (
          <div key={n.id} className="card ann">
            <div className="ann-h"><h3>{n.title}</h3>{course && <AnnouncementDrawerButton courseId={course.id} announcement={n} />}</div>
            <p className="prose">{n.body}</p>
            <span className="td-s">Published {fmtDateTime(n.publishedAt)}{n.updatedAt !== n.publishedAt ? ` · edited ${fmtDateTime(n.updatedAt)}` : ""}</span>
          </div>
        ))}
        {!items.length && <div className="card empty"><strong>No announcements</strong><span>Post one to this class.</span></div>}
      </div>
    </Shell>
  );
}

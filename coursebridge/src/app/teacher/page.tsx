import Link from "next/link";
import { Shell } from "@/components/shell";
import { IArrowGo, IChevron, IClasses, IStatGo } from "@/components/icons";
import { requireRole } from "@/server/session.ts";
import { listActivity, listAssignments, listCourses, overviewStats } from "@/server/teacher.ts";
import { dueRel, fmtDateTime, fmtToday } from "@/lib/format";
import { AssignmentDrawerButton, ClassDrawerButton } from "./actions";

export default async function TeacherOverview() {
  const me = await requireRole("teacher", "/teacher");
  const [courses, assignments, activity, stats] = await Promise.all([
    listCourses(me.id, "active"), listAssignments(me.id, { state: "published" }), listActivity(me.id, 8), overviewStats(me.id),
  ]);
  const s = stats!;
  const tiles = [
    { label: "Active classes", value: s.active_classes, note: `${courses.reduce((n, c) => n + c.enrollmentCount, 0)} enrollments`, href: "/teacher/classes" },
    { label: "Published assignments", value: s.published, note: "Visible to students", href: "/teacher/assignments?state=published" },
    { label: "Due in the next 7 days", value: s.due_week, note: "Upcoming deadlines", href: "/teacher/assignments?state=published" },
    { label: "Turned in, awaiting review", value: s.awaiting, note: `${s.returned} returned with feedback`, href: "/teacher/assignments" },
  ];
  const opts = courses.map((c) => ({ id: c.id, code: c.code, title: c.title }));
  return (
    <Shell person={me} active="overview" crumbs={["Overview"]}>
      <div className="ph">
        <div><h1>Overview</h1><p className="sub">{fmtToday()} · Teaching {courses.length} active classes</p></div>
        <div className="ph-a"><ClassDrawerButton /><AssignmentDrawerButton courses={opts} /></div>
      </div>
      <div className="grid-4">
        {tiles.map((t) => (
          <Link key={t.label} href={t.href} className="card stat" style={{ textDecoration: "none", color: "inherit" }}>
            <span className="stat-l">{t.label}</span><span className="stat-v">{t.value}</span><span className="stat-n">{t.note}</span>
            <span className="stat-go"><IStatGo /></span>
          </Link>
        ))}
      </div>
      <div className="two">
        <div>
          <div className="sec-h"><h2>My classes</h2><Link className="btn-link" href="/teacher/classes">All classes<IChevron /></Link></div>
          {courses.length ? (
            <div className="grid-cards">
              {courses.map((c) => {
                const upcoming = assignments.filter((a) => a.courseId === c.id && new Date(a.dueAt) > new Date());
                const next = upcoming[0];
                return (
                  <Link key={c.id} href={`/teacher/classes/${c.id}`} className="card ccard">
                    <span className="ccard-top"><span className="chip">{c.code}</span><span className="td-s">{c.section}</span></span>
                    <span><span className="ccard-t">{c.title}</span><span className="ccard-s">{next ? `Next: ${next.title} · ${dueRel(next.dueAt).text}` : "Nothing due"}</span></span>
                    <span className="ccard-f"><span><b>{c.enrollmentCount}</b> students</span><span><b>{upcoming.length}</b> upcoming</span><span className="go"><IArrowGo /></span></span>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="card empty"><span className="empty-ic"><IClasses /></span><strong>No active classes</strong><span>Create a class to start publishing assignments.</span><ClassDrawerButton label="Create class" primary /></div>
          )}
        </div>
        <div>
          <div className="sec-h"><h2>Recent activity</h2></div>
          <div className="card feed">
            {activity.map((a) => (
              <div key={a.id} className="feed-i"><span className={`dot k-${a.kind}`} /><div><p className="feed-t">{a.text}</p><p className="feed-m">{fmtDateTime(a.createdAt)}</p></div></div>
            ))}
            {!activity.length && <div className="empty"><span>No activity yet.</span></div>}
          </div>
        </div>
      </div>
    </Shell>
  );
}

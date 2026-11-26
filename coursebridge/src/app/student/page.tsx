import Link from "next/link";
import { Shell } from "@/components/shell";
import { IArrowGo, IChevron, ICheck } from "@/components/icons";
import { requireRole } from "@/server/session.ts";
import { readStudentOverview } from "@/server/student.ts";
import { badge, dueRel, fmtDate, fmtToday, LABEL } from "@/lib/format";

export default async function StudentOverview() {
  const me = await requireRole("student", "/student");
  const { courses, assignments, submissions: subs } = await readStudentOverview(me.id);
  const code = new Map(courses.map((c) => [c.id, c.code]));
  const state = new Map(subs.map((s) => [s.assignmentId, s.status]));
  const assignmentById = new Map(assignments.map((assignment) => [assignment.id, assignment]));
  const upcoming = assignments.filter((a) => (state.get(a.id) ?? "assigned") === "assigned");
  const upcomingByCourse = new Map<string, typeof upcoming>();
  for (const assignment of upcoming) {
    const list = upcomingByCourse.get(assignment.courseId) ?? [];
    list.push(assignment);
    upcomingByCourse.set(assignment.courseId, list);
  }
  return (
    <Shell person={me} active="overview" crumbs={["Overview"]}>
      <div className="ph"><div><h1>Welcome back, {me.displayName.split(" ")[0]}</h1><p className="sub">{fmtToday()} · {upcoming.length ? `${upcoming.length} to turn in` : "Nothing to turn in"}</p></div></div>
      <div className="two">
        <div className="stack">
          <div className="card">
            <div className="card-h"><h2>Upcoming deadlines</h2></div>
            {upcoming.map((a) => {
              const rel = dueRel(a.dueAt);
              return (
                <div key={a.id} className="lrow">
                  <div className="cell"><Link className="link" href={`/student/assignments/${a.id}`}>{a.title}</Link><span className="td-s">{code.get(a.courseId)} · Due {fmtDate(a.dueAt)}</span></div>
                  <div className="lrow-r"><span className={rel.cls} style={{ fontSize: 13 }}>{rel.text}</span><span className={badge("assigned")}>Assigned</span></div>
                </div>
              );
            })}
            {!upcoming.length && <div className="empty"><span className="empty-ic"><ICheck size={18} /></span><strong>You’re all caught up</strong><span>Nothing is due right now. New work appears here once your teacher publishes it.</span></div>}
          </div>
          <div>
            <div className="sec-h"><h2>My classes</h2><Link className="btn-link" href="/student/classes">Join a class<IChevron /></Link></div>
            <div className="grid-cards">
              {courses.map((c) => {
                const list = upcomingByCourse.get(c.id) ?? [];
                return (
                  <Link key={c.id} href={`/student/classes/${c.id}`} className="card ccard">
                    <span className="ccard-top"><span className="chip">{c.code}</span><span className="td-s">{c.section}</span></span>
                    <span><span className="ccard-t">{c.title}</span><span className="ccard-s">{list[0] ? `Next: ${list[0].title}` : "Nothing due"}</span></span>
                    <span className="ccard-f"><span><b>{list.length}</b> upcoming</span><span className="go"><IArrowGo /></span></span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
        <div className="card">
          <div className="card-h"><h2>Recent work</h2></div>
          {subs.filter((s) => s.status !== "assigned").slice(0, 6).map((s) => {
            const a = assignmentById.get(s.assignmentId);
            return (
              <div key={s.id} className="lrow">
                <div className="cell"><Link className="link" href={`/student/assignments/${s.assignmentId}`}>{a?.title ?? "Assignment"}</Link><span className="td-s">{a ? code.get(a.courseId) : ""}</span></div>
                <span className={badge(s.status)}>{LABEL[s.status]}</span>
              </div>
            );
          })}
          {!subs.some((s) => s.status !== "assigned") && <div className="empty"><span>No turned-in work yet.</span></div>}
        </div>
      </div>
    </Shell>
  );
}

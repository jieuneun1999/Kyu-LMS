import Link from "next/link";
import { Shell } from "@/components/shell";
import { IArrowGo, IChevron, ICheck } from "@/components/icons";
import { requireRole } from "@/server/session.ts";
import { listAssignments, listCourses, listSubmissions } from "@/server/student.ts";
import { badge, dueRel, fmtDate, fmtToday, LABEL } from "@/lib/format";

export default async function StudentOverview() {
  const me = await requireRole("student", "/student");
  const courses = await listCourses(me.id);
  const [assignmentLists, subs] = await Promise.all([Promise.all(courses.map((c) => listAssignments(me.id, c.id))), listSubmissions(me.id)]);
  const code = new Map(courses.map((c) => [c.id, c.code]));
  const state = new Map(subs.map((s) => [s.assignmentId, s.status]));
  const all = assignmentLists.flat().sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  const upcoming = all.filter((a) => (state.get(a.id) ?? "assigned") === "assigned");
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
              {courses.map((c, i) => {
                const list = assignmentLists[i].filter((a) => (state.get(a.id) ?? "assigned") === "assigned");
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
            const a = all.find((x) => x.id === s.assignmentId);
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

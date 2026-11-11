import Link from "next/link";
import { Shell } from "@/components/shell";
import { requireRole } from "@/server/session.ts";
import { listAssignments, listCourses } from "@/server/teacher.ts";
import { badge, dueRel, fmtDate, LABEL } from "@/lib/format";
import { AssignmentDrawerButton } from "../actions";

const STATES = ["draft", "published", "archived"];

export default async function Assignments({ searchParams }: { searchParams: Promise<{ state?: string; course?: string }> }) {
  const me = await requireRole("teacher", "/teacher/assignments");
  const q = await searchParams;
  const state = q.state && STATES.includes(q.state) ? q.state : undefined;
  const courses = await listCourses(me.id);
  const courseId = courses.some((c) => c.id === q.course) ? q.course : undefined;
  const assignments = await listAssignments(me.id, { state, courseId });
  const code = new Map(courses.map((c) => [c.id, c.code]));
  const href = (o: { state?: string; course?: string }) => {
    const p = new URLSearchParams();
    const s = "state" in o ? o.state : state;
    const c = "course" in o ? o.course : courseId;
    if (s) p.set("state", s);
    if (c) p.set("course", c);
    return `/teacher/assignments${p.size ? `?${p}` : ""}`;
  };
  return (
    <Shell person={me} active="assignments" crumbs={["Assignments"]}>
      <div className="ph">
        <div><h1>Assignments</h1><p className="sub">Edits update the same assignment in place; students see changes on their next sync.</p></div>
        <div className="ph-a"><AssignmentDrawerButton courses={courses.filter((c) => c.status === "active").map((c) => ({ id: c.id, code: c.code, title: c.title }))} defaultCourseId={courseId} /></div>
      </div>
      <div className="tb">
        <div className="seg" role="group" aria-label="Filter by state">
          {[undefined, ...STATES].map((s) => (
            <Link key={s ?? "all"} href={href({ state: s })} className={state === s ? "on" : ""} style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", height: 30, padding: "0 12px", borderRadius: 8, fontSize: 13, fontWeight: 500, color: state === s ? "var(--ink)" : "var(--muted)", background: state === s ? "var(--seg-on)" : "transparent", boxShadow: state === s ? "var(--shadow-1),0 0 0 1px var(--line)" : "none" }}>
              {s ? LABEL[s] : "All"}
            </Link>
          ))}
        </div>
        <div className="seg" role="group" aria-label="Filter by class">
          {[undefined, ...courses.map((c) => c.id)].map((c) => (
            <Link key={c ?? "all"} href={href({ course: c })} style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", height: 30, padding: "0 12px", borderRadius: 8, fontSize: 13, fontWeight: 500, color: courseId === c ? "var(--ink)" : "var(--muted)", background: courseId === c ? "var(--seg-on)" : "transparent", boxShadow: courseId === c ? "var(--shadow-1),0 0 0 1px var(--line)" : "none" }}>
              {c ? code.get(c) : "All classes"}
            </Link>
          ))}
        </div>
      </div>
      <div className="tbl-wrap"><div className="tbl">
        <div className="tr th t-asg"><span>Assignment</span><span>Class</span><span>Due</span><span>Turned in</span><span>Version</span><span>State</span><span /></div>
        {assignments.map((a) => (
          <div key={a.id} className="tr t-asg">
            <div className="cell"><Link className="link" href={`/teacher/assignments/${a.id}`}>{a.title}</Link></div>
            <span><span className="chip">{code.get(a.courseId)}</span></span>
            <div className="cell"><span>{fmtDate(a.dueAt)}</span><span className={dueRel(a.dueAt).cls} style={{ fontSize: 12 }}>{dueRel(a.dueAt).text}</span></div>
            <span>{a.turnedInCount}/{a.enrolledCount}</span>
            <span className="td-s">v{a.version}</span>
            <span><span className={badge(a.state)}>{LABEL[a.state]}</span></span>
            <span style={{ display: "flex", justifyContent: "flex-end" }}><Link className="btn btn-sm" href={`/teacher/assignments/${a.id}`}>Open</Link></span>
          </div>
        ))}
        {!assignments.length && <div className="empty"><strong>No assignments match</strong><span>Change the filters or create one.</span></div>}
      </div></div>
    </Shell>
  );
}

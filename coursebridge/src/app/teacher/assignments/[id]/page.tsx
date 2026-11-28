import Link from "next/link";
import { notFound } from "next/navigation";
import { Shell } from "@/components/shell";
import { IBack } from "@/components/icons";
import { requireRole } from "@/server/session.ts";
import { getAssignment, getCourse, listMaterials, submissionRoster } from "@/server/teacher.ts";
import { badge, dueRel, fileTag, fmtDateTime, LABEL } from "@/lib/format";
import { AssignmentDrawerButton, ReviewButton, TransitionButton, type RosterRow } from "../../actions";

export default async function TeacherAssignment({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireRole("teacher", `/teacher/assignments/${id}`);
  const a = await getAssignment(me.id, id).catch(() => null);
  if (!a) notFound();
  const [{ course }, roster, materials] = await Promise.all([getCourse(me.id, a.courseId), submissionRoster(me.id, id), listMaterials(me.id, a.courseId)]);
  const linked = materials.filter((m) => m.assignmentId === a.id);
  const rel = dueRel(a.dueAt);
  return (
    <Shell person={me} active="assignments" crumbs={["Assignments", a.title]}>
      <Link className="back" href={`/teacher/classes/${course.id}`}><IBack />{course.code} · {course.title}</Link>
      <div className="ph">
        <div>
          <h1>{a.title}</h1>
          <div className="meta-row"><span className={badge(a.state)}>{LABEL[a.state]}</span><span>Due {fmtDateTime(a.dueAt)}</span><span className={rel.cls}>{rel.text}</span><span>v{a.version} · edited {fmtDateTime(a.updatedAt)}</span>{a.maxPoints !== null && <span>{a.maxPoints} pts</span>}</div>
        </div>
        <div className="ph-a">
          <AssignmentDrawerButton courses={[{ id: course.id, code: course.code, title: course.title }]} assignment={a} primary={false} />
          {a.state === "draft" && <TransitionButton id={a.id} transition="publish" label="Publish" />}
          {a.state === "published" && <TransitionButton id={a.id} transition="archive" label="Archive" danger />}
          {a.state === "archived" && <TransitionButton id={a.id} transition="restore" label="Restore as draft" />}
        </div>
      </div>
      <div className="detail">
        <div className="stack">
          <div className="card">
            <div className="card-h"><h2>Instructions</h2></div>
            <div className="card-b"><p className="prose">{a.description || "No instructions."}</p></div>
          </div>
          <div className="card">
            <div className="card-h"><h2>Submissions</h2><span className="td-s">{a.turnedInCount} of {a.enrolledCount} turned in</span></div>
            <div style={{ overflowX: "auto" }}><div style={{ minWidth: 560 }}>
              <div className="tr th t-sub" style={{ borderRadius: 0 }}><span>Student</span><span>Status</span><span>Submitted at</span><span /></div>
              {roster.map((r) => {
                const s = r.submission;
                return (
                  <div key={r.student.id} className="tr t-sub">
                    <div className="who"><span className="av-s">{r.student.displayName.split(" ").map((p) => p[0]).join("").slice(0, 2)}</span><span>{r.student.displayName}</span></div>
                    <span><span className={badge(r.status)}>{LABEL[r.status]}</span>{s?.late && <span className="td-s"> · late</span>}</span>
                    <span className="td-s">{s?.submittedAt ? fmtDateTime(s.submittedAt) : "—"}</span>
                    <span style={{ display: "flex", justifyContent: "flex-end" }}>
                      <ReviewButton row={r as RosterRow} title={a.title} maxPoints={a.maxPoints} label={!s || s.status === "assigned" ? "View" : s.status === "returned" ? "View feedback" : "Review"} primary={s?.status === "turned_in"} />
                    </span>
                  </div>
                );
              })}
              {!roster.length && <div className="empty"><span>No students enrolled. Share the join code {course.joinCode}.</span></div>}
            </div></div>
          </div>
        </div>
        <div className="stack sticky">
          <div className="card">
            <div className="card-h"><h2>Details</h2></div>
            <div className="card-b dl">
              <div className="dl-r"><span>Class</span><span>{course.code}</span></div>
              <div className="dl-r"><span>State</span><span>{LABEL[a.state]}</span></div>
              <div className="dl-r"><span>Version</span><span>{a.version}</span></div>
              <div className="dl-r"><span>Assignment ID</span><span className="mono">{a.id.slice(0, 8)}…</span></div>
            </div>
          </div>
          <div className="card">
            <div className="card-h"><h2>Materials</h2></div>
            <div className="card-b res">
              {linked.map((m) => (
                <a key={m.id} className="file" href={`/api/v1/teacher/materials/${m.id}/content`} style={{ textDecoration: "none", color: "inherit" }}>
                  <span className="ftag">{fileTag(m.fileName, m.category)}</span><div className="file-t"><strong>{m.title}</strong><span>v{m.version}</span></div>
                </a>
              ))}
              {a.attachmentRefs.map((r) => <div key={r} className="note">{r}</div>)}
              {!linked.length && !a.attachmentRefs.length && <span className="td-s">No linked materials.</span>}
            </div>
          </div>
        </div>
      </div>
    </Shell>
  );
}

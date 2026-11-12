import Link from "next/link";
import { notFound } from "next/navigation";
import { Shell } from "@/components/shell";
import { IBack } from "@/components/icons";
import { requireRole } from "@/server/session.ts";
import { getAssignment, getCourse, listMaterials, listSubmissions } from "@/server/student.ts";
import { badge, dueRel, fileTag, fmtDateTime, LABEL } from "@/lib/format";
import { TurnIn } from "../../actions";

export default async function StudentAssignment({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireRole("student", `/student/assignments/${id}`);
  const detail = await getAssignment(me.id, id).catch(() => null);
  if (!detail) notFound();
  const { assignment: a, capability } = detail;
  const [course, materials, subs] = await Promise.all([getCourse(me.id, a.courseId), listMaterials(me.id, a.courseId), listSubmissions(me.id, a.id)]);
  const sub = subs[0] ?? null;
  const status = sub?.status ?? "assigned";
  const rel = dueRel(a.dueAt);
  const linked = materials.filter((m) => m.assignmentId === a.id);
  return (
    <Shell person={me} active="classes" crumbs={["Classes", course.code, a.title]}>
      <Link className="back" href={`/student/classes/${course.id}`}><IBack />{course.code} · {course.title}</Link>
      <div className="ph"><div><h1>{a.title}</h1><div className="meta-row"><span>Due {fmtDateTime(a.dueAt)}</span>{status === "assigned" && <span className={rel.cls}>{rel.text}</span>}{a.maxPoints !== null && <span>{a.maxPoints} pts</span>}</div></div></div>
      <div className="detail">
        <div className="stack">
          <div className="card"><div className="card-h"><h2>Instructions</h2></div><div className="card-b"><p className="prose">{a.description || "No instructions."}</p></div></div>
          {linked.length > 0 && (
            <div className="card"><div className="card-h"><h2>Materials</h2></div><div className="card-b res">
              {linked.map((m) => (
                <a key={m.id} className="file" href={`/api/v1/student/session-materials/${m.id}/content`} style={{ textDecoration: "none", color: "inherit" }}>
                  <span className="ftag">{fileTag(m.fileName, m.category)}</span><div className="file-t"><strong>{m.title}</strong><span>v{m.version}</span></div>
                </a>
              ))}
            </div></div>
          )}
        </div>
        <div className="stack sticky">
          <div className="card">
            <div className="card-h"><h2>Your work</h2><span className={badge(status)}>{LABEL[status]}</span></div>
            <TurnIn assignmentId={a.id} title={a.title} sub={sub} maxBytes={capability.maxBytes}
              fmt={{ submitted: sub?.submittedAt ? fmtDateTime(sub.submittedAt) : undefined, returned: sub?.returnedAt ? fmtDateTime(sub.returnedAt) : undefined }} />
          </div>
        </div>
      </div>
    </Shell>
  );
}

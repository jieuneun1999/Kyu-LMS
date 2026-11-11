import Link from "next/link";
import { notFound } from "next/navigation";
import { Shell } from "@/components/shell";
import { IBack } from "@/components/icons";
import { requireRole } from "@/server/session.ts";
import { getCourse, listAnnouncements, listAssignments, listMaterials } from "@/server/teacher.ts";
import { badge, dueRel, fileTag, fmtBytes, fmtDate, fmtDateTime, LABEL } from "@/lib/format";
import { AnnouncementDrawerButton, ArchiveClassButton, AssignmentDrawerButton, ClassDrawerButton, JoinCodeBox, MaterialDrawerButton } from "../../actions";

const TABS = ["assignments", "materials", "announcements", "people"] as const;
type Tab = (typeof TABS)[number];

export default async function ClassWorkspace({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { id } = await params;
  const requested = (await searchParams).tab ?? "";
  const tab: Tab = (TABS as readonly string[]).includes(requested) ? (requested as Tab) : "assignments";
  const me = await requireRole("teacher", `/teacher/classes/${id}`);
  const data = await getCourse(me.id, id).catch(() => null);
  if (!data) notFound();
  const { course, enrollments } = data;
  const [assignments, materials, announcements] = await Promise.all([listAssignments(me.id, { courseId: id }), listMaterials(me.id, id), listAnnouncements(me.id, id)]);
  const counts: Record<Tab, number> = { assignments: assignments.length, materials: materials.length, announcements: announcements.length, people: enrollments.filter((e) => e.status === "active").length };
  return (
    <Shell person={me} active="classes" crumbs={["Classes", course.code]}>
      <Link className="back" href="/teacher/classes"><IBack />All classes</Link>
      <div className="card ws-h">
        <div>
          <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 6 }}><span className="chip">{course.code}</span><span className={badge(course.status)}>{LABEL[course.status]}</span></div>
          <h1 style={{ fontSize: 22, fontWeight: 600 }}>{course.title}</h1>
          <p className="sub">{course.section}{course.description ? ` · ${course.description}` : ""}</p>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "flex-start" }}>
          <span className="td-s">Join code</span>
          <JoinCodeBox id={course.id} code={course.joinCode} />
          <div style={{ display: "flex", gap: 8 }}><ClassDrawerButton course={course} label="Edit" /><ArchiveClassButton id={course.id} status={course.status} /></div>
        </div>
      </div>
      <nav className="tabs" aria-label="Class sections">
        {TABS.map((t) => (
          <Link key={t} href={`?tab=${t}`} className={`tab${tab === t ? " on" : ""}`} aria-current={tab === t ? "page" : undefined} style={{ textDecoration: "none" }}>
            {t[0].toUpperCase() + t.slice(1)}<em>{counts[t]}</em>
          </Link>
        ))}
      </nav>
      {tab === "assignments" && (
        <div className="card">
          <div className="card-h"><h2>Assignments</h2><AssignmentDrawerButton courses={[{ id: course.id, code: course.code, title: course.title }]} defaultCourseId={course.id} small /></div>
          {assignments.map((a) => (
            <div key={a.id} className="lrow">
              <div className="cell"><Link className="link" href={`/teacher/assignments/${a.id}`}>{a.title}</Link><span className="td-s">Due {fmtDate(a.dueAt)} · v{a.version}</span></div>
              <div className="lrow-r"><span className={dueRel(a.dueAt).cls} style={{ fontSize: 13 }}>{dueRel(a.dueAt).text}</span><span className="td-s">{a.turnedInCount}/{a.enrolledCount} turned in</span><span className={badge(a.state)}>{LABEL[a.state]}</span></div>
            </div>
          ))}
          {!assignments.length && <div className="empty"><span>No assignments in this class yet.</span></div>}
        </div>
      )}
      {tab === "materials" && (
        <div className="card">
          <div className="card-h"><h2>Materials</h2><MaterialDrawerButton courseId={course.id} assignments={assignments.map((a) => ({ id: a.id, title: a.title }))} /></div>
          {materials.map((m) => (
            <div key={m.id} className="lrow">
              <div className="who"><span className="ftag">{fileTag(m.fileName, m.category)}</span><div className="cell"><span style={{ fontWeight: 600 }}>{m.title}</span><span className="td-s">v{m.version} · {fmtBytes(m.sizeBytes)} · updated {fmtDateTime(m.updatedAt)}</span></div></div>
              <div className="lrow-r"><a className="btn btn-sm" href={`/api/v1/teacher/materials/${m.id}/content`}>Download</a></div>
            </div>
          ))}
          {!materials.length && <div className="empty"><span>No materials yet.</span></div>}
        </div>
      )}
      {tab === "announcements" && (
        <div className="stack">
          <div className="sec-h"><h2>Announcements</h2><AnnouncementDrawerButton courseId={course.id} /></div>
          {announcements.map((n) => (
            <div key={n.id} className="card ann">
              <div className="ann-h"><h3>{n.title}</h3><AnnouncementDrawerButton courseId={course.id} announcement={n} /></div>
              <p className="prose">{n.body}</p>
              <span className="td-s">Published {fmtDateTime(n.publishedAt)}{n.updatedAt !== n.publishedAt ? ` · edited ${fmtDateTime(n.updatedAt)}` : ""}</span>
            </div>
          ))}
          {!announcements.length && <div className="card empty"><span>No announcements yet.</span></div>}
        </div>
      )}
      {tab === "people" && (
        <div className="card">
          <div className="card-h"><h2>Enrolled students</h2><span className="td-s">Students join with code {course.joinCode}</span></div>
          {enrollments.map((e) => (
            <div key={e.student.id} className="lrow">
              <div className="who"><span className="av-s">{e.student.displayName.split(" ").map((p) => p[0]).join("").slice(0, 2)}</span><span>{e.student.displayName}</span></div>
              <div className="lrow-r"><span className="td-s">Joined {fmtDate(e.joinedAt)}</span><span className={badge(e.status)}>{LABEL[e.status]}</span></div>
            </div>
          ))}
          {!enrollments.length && <div className="empty"><span>No students yet. Share the join code.</span></div>}
        </div>
      )}
    </Shell>
  );
}

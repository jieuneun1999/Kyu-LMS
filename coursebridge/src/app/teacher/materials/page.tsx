import Link from "next/link";
import { Shell } from "@/components/shell";
import { requireRole } from "@/server/session.ts";
import { listAssignments, listCourses, listMaterials } from "@/server/teacher.ts";
import { fileTag, fmtBytes, fmtDateTime } from "@/lib/format";
import { MaterialDrawerButton, MaterialVersionButton, RemoveMaterialButton } from "../actions";

export default async function Materials({ searchParams }: { searchParams: Promise<{ course?: string }> }) {
  const me = await requireRole("teacher", "/teacher/materials");
  const courses = (await listCourses(me.id)).filter((c) => c.status === "active");
  const q = await searchParams;
  const course = courses.find((c) => c.id === q.course) ?? courses[0];
  const [materials, assignments] = course ? await Promise.all([listMaterials(me.id, course.id), listAssignments(me.id, { courseId: course.id })]) : [[], []];
  const asgTitle = new Map(assignments.map((a) => [a.id, a.title]));
  return (
    <Shell person={me} active="materials" crumbs={["Materials", course?.code ?? ""]}>
      <div className="ph">
        <div><h1>Materials</h1><p className="sub">Each material keeps a stable ID; uploading a new file appends a version.</p></div>
        {course && <div className="ph-a"><MaterialDrawerButton courseId={course.id} assignments={assignments.map((a) => ({ id: a.id, title: a.title }))} /></div>}
      </div>
      <nav className="tabs" aria-label="Class">
        {courses.map((c) => <Link key={c.id} href={`?course=${c.id}`} className={`tab${c.id === course?.id ? " on" : ""}`} style={{ textDecoration: "none" }}>{c.code}</Link>)}
      </nav>
      <div className="tbl-wrap"><div className="tbl">
        <div className="tr th t-mat"><span>Material</span><span>Type</span><span>Version</span><span>Assignment</span><span>Size</span><span>Updated</span><span /></div>
        {materials.map((m) => (
          <div key={m.id} className="tr t-mat">
            <div className="who"><span className="ftag">{fileTag(m.fileName, m.category)}</span><div className="cell"><span style={{ fontWeight: 600 }}>{m.title}</span><span className="td-s mono">{m.sourceReference.slice(0, 40)}</span></div></div>
            <span className="soft">{m.category.toUpperCase()}</span>
            <span>v{m.version}</span>
            <span className="td-s">{m.assignmentId ? asgTitle.get(m.assignmentId) : "Course-wide"}</span>
            <span className="td-s">{fmtBytes(m.sizeBytes)}</span>
            <span className="td-s">{fmtDateTime(m.updatedAt)}</span>
            <span style={{ display: "flex", gap: 6, justifyContent: "flex-end", flexWrap: "wrap" }}>
              <a className="btn btn-sm" href={`/api/v1/teacher/materials/${m.id}/content`}>{m.category === "link" ? "Open" : "Download"}</a>
              <MaterialVersionButton id={m.id} isLink={m.category === "link"} />
              <RemoveMaterialButton id={m.id} title={m.title} />
            </span>
          </div>
        ))}
        {!materials.length && <div className="empty"><strong>No materials</strong><span>Add a PDF, DOCX, PPTX or https link for this class.</span></div>}
      </div></div>
    </Shell>
  );
}

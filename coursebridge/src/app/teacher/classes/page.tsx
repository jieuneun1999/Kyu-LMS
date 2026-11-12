import Link from "next/link";
import { Shell } from "@/components/shell";
import { requireRole } from "@/server/session.ts";
import { listAssignments, listCourses } from "@/server/teacher.ts";
import { badge, LABEL } from "@/lib/format";
import { ClassDrawerButton } from "../actions";

export default async function Classes() {
  const me = await requireRole("teacher", "/teacher/classes");
  const [courses, assignments] = await Promise.all([listCourses(me.id), listAssignments(me.id, {})]);
  return (
    <Shell person={me} active="classes" crumbs={["Classes"]}>
      <div className="ph">
        <div><h1>Classes</h1><p className="sub">{courses.filter((c) => c.status === "active").length} active · join codes let students enroll themselves</p></div>
        <div className="ph-a"><ClassDrawerButton primary /></div>
      </div>
      <div className="tbl-wrap"><div className="tbl">
        <div className="tr th t-cls"><span>Class</span><span>Section</span><span>Students</span><span>Published</span><span>Join code</span><span>Status</span><span /></div>
        {courses.map((c) => (
          <div key={c.id} className="tr t-cls">
            <div className="cell"><Link className="link" href={`/teacher/classes/${c.id}`}>{c.title}</Link><span className="td-s">{c.code}</span></div>
            <span className="soft">{c.section}</span>
            <span>{c.enrollmentCount}</span>
            <span>{assignments.filter((a) => a.courseId === c.id && a.state === "published").length}</span>
            <span className="mono">{c.joinCode}</span>
            <span><span className={badge(c.status)}>{LABEL[c.status]}</span></span>
            <span style={{ display: "flex", justifyContent: "flex-end" }}><Link className="btn btn-sm" href={`/teacher/classes/${c.id}`}>Open</Link></span>
          </div>
        ))}
        {!courses.length && <div className="empty"><strong>No classes yet</strong><span>Create your first class.</span></div>}
      </div></div>
    </Shell>
  );
}

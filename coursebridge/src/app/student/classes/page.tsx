import Link from "next/link";
import { Shell } from "@/components/shell";
import { IArrowGo } from "@/components/icons";
import { requireRole } from "@/server/session.ts";
import { listCourses } from "@/server/student.ts";
import { JoinForm } from "../actions";

export default async function StudentClasses() {
  const me = await requireRole("student", "/student/classes");
  const courses = await listCourses(me.id);
  return (
    <Shell person={me} active="classes" crumbs={["Classes"]}>
      <div className="ph"><div><h1>Classes</h1><p className="sub">Enter the 6-character code your teacher shared to join a class.</p></div></div>
      <div className="card card-b" style={{ marginBottom: 20 }}><JoinForm /></div>
      <div className="grid-cards">
        {courses.map((c) => (
          <Link key={c.id} href={`/student/classes/${c.id}`} className="card ccard">
            <span className="ccard-top"><span className="chip">{c.code}</span><span className="td-s">{c.section}</span></span>
            <span><span className="ccard-t">{c.title}</span><span className="ccard-s">{c.description}</span></span>
            <span className="ccard-f"><span>Open class</span><span className="go"><IArrowGo /></span></span>
          </Link>
        ))}
      </div>
      {!courses.length && <div className="card empty"><strong>No classes yet</strong><span>Join a class with its code.</span></div>}
    </Shell>
  );
}

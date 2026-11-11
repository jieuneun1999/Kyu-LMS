import Link from "next/link";
import { notFound } from "next/navigation";
import { Shell } from "@/components/shell";
import { IBack } from "@/components/icons";
import { requireRole } from "@/server/session.ts";
import { getCourse, listAnnouncements, listAssignments, listMaterials, listSubmissions } from "@/server/student.ts";
import { badge, dueRel, fileTag, fmtBytes, fmtDate, fmtDateTime, LABEL } from "@/lib/format";

const TABS = ["assignments", "materials", "announcements"] as const;
type Tab = (typeof TABS)[number];

export default async function StudentClass({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { id } = await params;
  const requested = (await searchParams).tab ?? "";
  const tab: Tab = (TABS as readonly string[]).includes(requested) ? (requested as Tab) : "assignments";
  const me = await requireRole("student", `/student/classes/${id}`);
  const course = await getCourse(me.id, id).catch(() => null);
  if (!course) notFound();
  const [assignments, materials, announcements, subs] = await Promise.all([listAssignments(me.id, id), listMaterials(me.id, id), listAnnouncements(me.id, id), listSubmissions(me.id)]);
  const state = new Map(subs.map((s) => [s.assignmentId, s.status]));
  const counts: Record<Tab, number> = { assignments: assignments.length, materials: materials.length, announcements: announcements.length };
  return (
    <Shell person={me} active="classes" crumbs={["Classes", course.code]}>
      <Link className="back" href="/student/classes"><IBack />All classes</Link>
      <div className="card ws-h">
        <div><span className="chip">{course.code}</span><h1 style={{ fontSize: 22, fontWeight: 600, marginTop: 6 }}>{course.title}</h1><p className="sub">{course.section}{course.description ? ` · ${course.description}` : ""}</p></div>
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
          {assignments.map((a) => {
            const st = state.get(a.id) ?? "assigned";
            return (
              <div key={a.id} className="lrow">
                <div className="cell"><Link className="link" href={`/student/assignments/${a.id}`}>{a.title}</Link><span className="td-s">Due {fmtDate(a.dueAt)}</span></div>
                <div className="lrow-r">{st === "assigned" && <span className={dueRel(a.dueAt).cls} style={{ fontSize: 13 }}>{dueRel(a.dueAt).text}</span>}<span className={badge(st)}>{LABEL[st]}</span></div>
              </div>
            );
          })}
          {!assignments.length && <div className="empty"><span>No published assignments yet.</span></div>}
        </div>
      )}
      {tab === "materials" && (
        <div className="card">
          {materials.map((m) => (
            <div key={m.id} className="lrow">
              <div className="who"><span className="ftag">{fileTag(m.fileName, m.category)}</span><div className="cell"><span style={{ fontWeight: 600 }}>{m.title}</span><span className="td-s">v{m.version} · {fmtBytes(m.sizeBytes)}</span></div></div>
              <a className="btn btn-sm" href={`/api/v1/student/session-materials/${m.id}/content`}>{m.category === "link" ? "Open" : "Download"}</a>
            </div>
          ))}
          {!materials.length && <div className="empty"><span>No materials yet.</span></div>}
        </div>
      )}
      {tab === "announcements" && (
        <div className="stack">
          {announcements.map((n) => (
            <div key={n.id} className="card ann"><h3>{n.title}</h3><p className="prose">{n.body}</p><span className="td-s">{fmtDateTime(n.publishedAt)}</span></div>
          ))}
          {!announcements.length && <div className="card empty"><span>No announcements yet.</span></div>}
        </div>
      )}
    </Shell>
  );
}

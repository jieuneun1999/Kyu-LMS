import Link from "next/link";
import type { Person } from "@/server/auth.ts";
import { DEMO_ACCOUNTS, showDemoSwitch } from "@/server/session.ts";
import { TopControls, ToastProvider } from "./client";
import { IAnnouncements, IAssignments, IClasses, IMaterials, IOverview, Logo } from "./icons";

export type NavKey = "overview" | "classes" | "assignments" | "materials" | "announcements";

const initials = (name: string) => name.replace(/^(Prof\.|Dr\.)\s+/, "").split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();

export function Shell({ person, active, crumbs, children }: { person: Person; active: NavKey; crumbs: string[]; children: React.ReactNode }) {
  const base = person.role === "teacher" ? "/teacher" : "/student";
  const items: { key: NavKey; label: string; href: string; icon: React.ReactNode }[] =
    person.role === "teacher"
      ? [
          { key: "overview", label: "Overview", href: "/teacher", icon: <IOverview /> },
          { key: "classes", label: "Classes", href: "/teacher/classes", icon: <IClasses /> },
          { key: "assignments", label: "Assignments", href: "/teacher/assignments", icon: <IAssignments /> },
          { key: "materials", label: "Materials", href: "/teacher/materials", icon: <IMaterials /> },
          { key: "announcements", label: "Announcements", href: "/teacher/announcements", icon: <IAnnouncements /> },
        ]
      : [
          { key: "overview", label: "Overview", href: "/student", icon: <IOverview /> },
          { key: "classes", label: "Classes", href: "/student/classes", icon: <IClasses /> },
        ];
  return (
    <ToastProvider>
      <div className="app">
        <aside className="side" aria-label="Primary navigation">
          <Link href={base} className="brand" style={{ textDecoration: "none", color: "inherit" }}>
            <span className="mark" aria-hidden="true"><Logo /></span>
            <span className="brand-t"><strong>Simulated Microsoft Teams</strong><span>Kyu practice environment</span></span>
          </Link>
          <nav className="nav">
            <span className="nav-lbl">{person.role === "teacher" ? "Teaching" : "Learning"}</span>
            {items.map((i) => (
              <Link key={i.key} href={i.href} className={`nav-i${i.key === active ? " on" : ""}`} aria-current={i.key === active ? "page" : undefined}>
                {i.icon}{i.label}
              </Link>
            ))}
          </nav>
          <div className="side-foot">
            <div className="sim-box">
              <strong>SIMULATION ENVIRONMENT</strong>
              <span>Synthetic data for the Kyu Academic Hub capstone demo. Not connected to Microsoft Teams, Microsoft Graph or any school system.</span>
            </div>
          </div>
        </aside>
        <div className="main">
          <header className="top">
            <div className="crumbs">
              <span>Simulated Microsoft Teams</span>
              {crumbs.map((c, i) => (
                <span key={i} style={{ display: "contents" }}>
                  <span aria-hidden="true">/</span>
                  {i === crumbs.length - 1 ? <b>{c}</b> : <span>{c}</span>}
                </span>
              ))}
            </div>
            <TopControls
              name={person.displayName}
              roleLabel={person.role === "teacher" ? "Teacher" : "Student"}
              initials={initials(person.displayName)}
              currentEmail={person.email}
              demoAccounts={showDemoSwitch() ? DEMO_ACCOUNTS.map((a) => ({ ...a })) : []}
            />
          </header>
          <main className="content"><section className="pg">{children}</section></main>
        </div>
      </div>
    </ToastProvider>
  );
}

// Repeatable synthetic seed for local CourseBridge. Run with the dev server STOPPED (PGlite is single-process):
//   node --conditions=react-server scripts/seed.mjs [--reset]
// --reset deletes only the local data directory inside coursebridge/. Dates are relative to now.
import { existsSync, readFileSync, rmSync, appendFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { join, resolve, sep } from "node:path";
import { docx, pdf, pptx } from "./fixtures.mjs";

if (process.env.NODE_ENV === "production") throw new Error("Refusing to seed in production.");

const root = resolve(process.cwd());
if (!existsSync(join(root, "src", "server", "schema.sql"))) throw new Error("Run from the coursebridge/ directory.");

// Load ignored local config without printing it.
const envFile = join(root, ".env.local");
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (m && m[2] !== "" && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}
if (!process.env.COURSEBRIDGE_SEED_PASSWORD) {
  process.env.COURSEBRIDGE_SEED_PASSWORD = randomBytes(12).toString("base64url");
  appendFileSync(envFile, `\nCOURSEBRIDGE_SEED_PASSWORD=${process.env.COURSEBRIDGE_SEED_PASSWORD}\n`);
  console.log("Generated a demo password into .env.local (not printed).");
}

const { dataDir, publicUrl } = await import("../src/server/config.ts");
const data = resolve(dataDir());
if (process.argv.includes("--reset")) {
  if (!data.startsWith(root + sep) || !data.endsWith(`${sep}.data`)) throw new Error(`Refusing to reset ${data}: not coursebridge/.data`);
  rmSync(data, { recursive: true, force: true });
  console.log("Reset local data directory.");
}

const { asService, one } = await import("../src/server/db.ts");
const { hashPassword } = await import("../src/server/crypto.ts");
const { putPrivate } = await import("../src/server/files.ts");
const { sha256 } = await import("../src/server/crypto.ts");

const password = process.env.COURSEBRIDGE_SEED_PASSWORD;
const DAY = 86_400_000;
const at = (days, hour = 23, minute = 59) => {
  const d = new Date(Date.now() + days * DAY);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
};

const people = [
  { key: "teacher", email: "teacher@coursebridge.test", role: "teacher", name: "Prof. Lea Navarro" },
  { key: "alex", email: "alex.reyes@coursebridge.test", role: "student", name: "Alex Reyes" },
  { key: "bea", email: "bea.santos@coursebridge.test", role: "student", name: "Bea Santos" },
  { key: "carlo", email: "carlo.mendoza@coursebridge.test", role: "student", name: "Carlo Mendoza" },
];

const classes = [
  { slug: "net101", code: "NET101", title: "Networking Fundamentals", section: "BSIT 2A", join: "NETQ7K",
    description: "Routing, switching and network design basics.", students: ["alex", "bea"] },
  { slug: "im201", code: "IM201", title: "Information Management", section: "BSIT 2B", join: "IMZ4PX",
    description: "Relational modelling, normalization and SQL.", students: ["alex", "carlo"] },
  { slug: "pm101", code: "PM101", title: "Project Management", section: "BSIT 3A", join: "PMH8RW",
    description: "Agile planning, charters and sprint delivery.", students: ["alex", "bea", "carlo"] },
];

const assignments = [
  { slug: "net-static-routing", cls: "net101", title: "Static Routing Laboratory", state: "published", due: at(4), points: 50,
    description: "Configure static routes between the three branch routers in the provided topology.\n\nSubmit one PDF or DOCX with your routing tables, a screenshot of a successful end-to-end ping and a short reflection." },
  { slug: "net-topology-report", cls: "net101", title: "Network Topology Report", state: "published", due: at(9), points: 100,
    description: "Compare bus, star and mesh topologies for a small campus network. 2–3 pages." },
  { slug: "im-normalization", cls: "im201", title: "Database Normalization Exercise", state: "published", due: at(2), points: 40,
    description: "Normalize the enrollment table to 3NF. Show each step and explain every dependency you remove." },
  { slug: "im-sql-lab", cls: "im201", title: "SQL Query Laboratory", state: "draft", due: at(11), points: 60,
    description: "Write the ten queries in the lab sheet against the sample schema." },
  { slug: "pm-sprint-backlog", cls: "pm101", title: "Sprint Backlog", state: "published", due: at(6), points: 30,
    description: "Break the capstone epic into user stories with estimates for Sprint 1." },
  { slug: "pm-project-charter", cls: "pm101", title: "Project Charter", state: "published", due: at(13), points: 80,
    description: "Draft the project charter: objectives, scope, stakeholders, risks and milestones." },
];

const materials = [
  { slug: "net-routing-pdf", cls: "net101", title: "Routing Fundamentals.pdf", category: "pdf", make: () => pdf("Routing Fundamentals", ["Static vs dynamic routing", "Administrative distance", "Default routes"]), asg: "net-static-routing" },
  { slug: "net-topologies-pptx", cls: "net101", title: "Network Topologies.pptx", category: "pptx", make: () => pptx("Network Topologies", ["Bus", "Star", "Mesh", "Hybrid"]) },
  { slug: "im-normalization-pdf", cls: "im201", title: "Normalization Lecture.pdf", category: "pdf", make: () => pdf("Normalization Lecture", ["1NF: atomic values", "2NF: no partial dependency", "3NF: no transitive dependency"]), asg: "im-normalization" },
  { slug: "im-schema-docx", cls: "im201", title: "Relational Schema Guide.docx", category: "docx", make: () => docx("Relational Schema Guide", ["Entities and keys", "Foreign key conventions"]) },
  { slug: "pm-agile-pptx", cls: "pm101", title: "Agile Planning Slides.pptx", category: "pptx", make: () => pptx("Agile Planning", ["User stories", "Story points", "Sprint planning"]), asg: "pm-sprint-backlog" },
  { slug: "pm-guidelines-pdf", cls: "pm101", title: "Project Guidelines.pdf", category: "pdf", make: () => pdf("Project Guidelines", ["Team roles", "Deliverables", "Grading"]) },
];

const announcements = [
  { slug: "net-welcome", cls: "net101", title: "Lab schedule this week", body: "Router lab is open Tuesday and Thursday 1–4 PM. Bring your console cable." },
  { slug: "im-welcome", cls: "im201", title: "Normalization office hours", body: "Drop by Wednesday 10 AM if the 3NF step is unclear." },
  { slug: "pm-welcome", cls: "pm101", title: "Team formation", body: "Teams of four are final. Your Scrum Master submits the backlog." },
];

const MIME = { pdf: "application/pdf", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation" };

await asService(async (tx) => {
  const ids = {};
  for (const p of people) {
    const row = await one(tx,
      `insert into cb_people (email, password_hash, role, display_name) values ($1, $2, $3, $4)
       on conflict (email) do update set password_hash = excluded.password_hash, role = excluded.role, display_name = excluded.display_name returning id`,
      [p.email, await hashPassword(password), p.role, p.name]);
    ids[p.key] = row.id;
  }
  const classIds = {};
  for (const c of classes) {
    const row = await one(tx,
      `insert into cb_classes (slug, title, code, section, description, join_code, owner_id) values ($1, $2, $3, $4, $5, $6, $7)
       on conflict (slug) do update set title = excluded.title, section = excluded.section, description = excluded.description returning id`,
      [c.slug, c.title, c.code, c.section, c.description, c.join, ids.teacher]);
    classIds[c.slug] = row.id;
    for (const s of c.students) {
      await tx.query("insert into cb_enrollments (class_id, student_id) values ($1, $2) on conflict do nothing", [row.id, ids[s]]);
    }
  }
  const asgIds = {};
  for (const a of assignments) {
    const row = await one(tx,
      `insert into cb_assignments (slug, class_id, title, description, due_at, state, max_points, updated_by) values ($1, $2, $3, $4, $5, $6, $7, $8)
       on conflict (slug) do update set title = excluded.title returning id`,
      [a.slug, classIds[a.cls], a.title, a.description, a.due, a.state, a.points, ids.teacher]);
    asgIds[a.slug] = row.id;
  }
  for (const m of materials) {
    const existing = await one(tx, "select id from cb_materials where slug = $1", [m.slug]);
    if (existing) continue;
    const bytes = m.make();
    const path = await putPrivate("materials", bytes);
    const row = await one(tx,
      "insert into cb_materials (slug, class_id, assignment_id, title, category) values ($1, $2, $3, $4, $5) returning id",
      [m.slug, classIds[m.cls], m.asg ? asgIds[m.asg] : null, m.title, m.category]);
    await tx.query(
      `insert into cb_material_versions (material_id, version, mime_type, file_name, size_bytes, sha256, storage_path, source_reference)
       values ($1, 1, $2, $3, $4, $5, $6, $7)`,
      [row.id, MIME[m.category], m.title, bytes.byteLength, sha256(bytes), path, `cb://materials/${row.id}/v1`]);
  }
  for (const n of announcements) {
    await tx.query("insert into cb_announcements (slug, class_id, title, body) values ($1, $2, $3, $4) on conflict (slug) do nothing",
      [n.slug, classIds[n.cls], n.title, n.body]);
  }
  for (const c of classes) {
    await tx.query("insert into cb_activity (class_id, actor_id, kind, text) select $1, $2, 'class', 'Seeded demo class ' || $3 where not exists (select 1 from cb_activity where class_id = $1)",
      [classIds[c.slug], ids.teacher, c.code]);
  }
  const clientId = process.env.COURSEBRIDGE_KYU_CLIENT_ID ?? "kyu-local";
  const redirect = process.env.COURSEBRIDGE_KYU_REDIRECT_URI ?? "http://127.0.0.1:3444/api/connections/simulated-lms/callback";
  await tx.query(
    `insert into cb_api_clients (client_id, name, redirect_uris) values ($1, 'Kyu Academic Hub (local)', $2)
     on conflict (client_id) do update set redirect_uris = excluded.redirect_uris, name = excluded.name`,
    [clientId, [redirect]]);
});

console.log(`Seeded ${people.length} people, ${classes.length} classes, ${assignments.length} assignments, ${materials.length} materials at ${publicUrl()}.`);
console.log("Demo accounts: teacher@coursebridge.test, alex.reyes@coursebridge.test, bea.santos@coursebridge.test, carlo.mendoza@coursebridge.test");
process.exit(0);

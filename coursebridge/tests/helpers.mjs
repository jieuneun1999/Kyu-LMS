// Isolated CourseBridge database per test process (node --test runs each file in its own process).
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

process.env.COURSEBRIDGE_DATA_DIR = mkdtempSync(join(tmpdir(), "cb-test-"));
process.env.COURSEBRIDGE_PUBLIC_URL = "http://127.0.0.1:3555";

export const db = await import("../src/server/db.ts");
export const crypto = await import("../src/server/crypto.ts");

const DAY = 86_400_000;
export const inDays = (n) => new Date(Date.now() + n * DAY).toISOString();

/** Two teachers, three students, classes with distinct enrollments, published + draft work. */
export async function world() {
  return db.asService(async (tx) => {
    const person = async (email, role, name) =>
      (await db.one(tx, "insert into cb_people (email, password_hash, role, display_name) values ($1, 'x', $2, $3) returning id", [email, role, name])).id;
    const t1 = await person("t1@cb.test", "teacher", "Teacher One");
    const t2 = await person("t2@cb.test", "teacher", "Teacher Two");
    const alex = await person("alex@cb.test", "student", "Alex");
    const bea = await person("bea@cb.test", "student", "Bea");
    const carlo = await person("carlo@cb.test", "student", "Carlo");
    const cls = async (code, owner, join) =>
      (await db.one(tx, "insert into cb_classes (title, code, section, join_code, owner_id) values ($1, $1, 'A', $2, $3) returning id", [code, join, owner])).id;
    const net = await cls("NET101", t1, "NETAAA");
    const im = await cls("IM201", t2, "IMBBBB");
    for (const [c, s] of [[net, alex], [net, bea], [im, carlo]]) {
      await tx.query("insert into cb_enrollments (class_id, student_id) values ($1, $2)", [c, s]);
    }
    const asg = async (c, title, state) =>
      (await db.one(tx, "insert into cb_assignments (class_id, title, due_at, state) values ($1, $2, $3, $4) returning id", [c, title, inDays(5), state])).id;
    const published = await asg(net, "Static Routing Laboratory", "published");
    const draft = await asg(net, "Draft Lab", "draft");
    const imPublished = await asg(im, "Normalization", "published");
    await tx.query(
      "insert into cb_api_clients (client_id, name, redirect_uris) values ('kyu-test', 'Kyu test', $1)",
      [["http://127.0.0.1:3444/api/connections/simulated-lms/callback"]],
    );
    return { t1, t2, alex, bea, carlo, net, im, published, draft, imPublished };
  });
}

export const rows = (uid, sql, params = []) => db.asUser(uid, (tx) => db.many(tx, sql, params));

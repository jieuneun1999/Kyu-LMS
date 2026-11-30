import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { kyuStudentNames, nameSubmissions } from "../../src/server/integrations/google-classroom/kyu-student-names.ts";

function database(t, { enrollments, accounts, fail = false }) {
  const saved = { url: process.env.NEXT_PUBLIC_SUPABASE_URL, key: process.env.SUPABASE_SECRET_KEY };
  Object.assign(process.env, { NEXT_PUBLIC_SUPABASE_URL: "https://db.example.com", SUPABASE_SECRET_KEY: "service" });
  t.after(() => {
    for (const [name, value] of [["NEXT_PUBLIC_SUPABASE_URL", saved.url], ["SUPABASE_SECRET_KEY", saved.key]]) {
      if (value === undefined) delete process.env[name]; else process.env[name] = value;
    }
  });
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const u = new URL(url);
    calls.push({ u, init });
    if (fail) throw new Error("database down");
    return Response.json(u.pathname.endsWith("/courses") ? enrollments : accounts);
  });
  return calls;
}

test("Kyu names only students in this class whose Google ID is on a submission", async (t) => {
  const id = randomUUID();
  const calls = database(t, {
    enrollments: [{ connected_account_id: id }, { connected_account_id: "not-an-id" }],
    accounts: [
      { provider_user_id: "101", display_name: " Mia Ramos " },
      { provider_user_id: "999", display_name: "Someone Not Asked For" },
      { provider_user_id: "102", display_name: "person@example.com" },
      { provider_user_id: "103", display_name: "Google account" },
      { provider_user_id: "104", display_name: "" },
    ],
  });
  assert.deepEqual([...await kyuStudentNames("11", ["101", "102", "103", "104"])], [["101", "Mia Ramos"]]);
  const [courses, accounts] = calls.map((c) => c.u.searchParams);
  assert.equal(courses.get("external_course_id"), "eq.11");
  assert.equal(courses.get("classroom_role"), "eq.student");
  assert.equal(courses.get("stale"), "is.false", "students who left the class are not named");
  assert.equal(accounts.get("id"), `in.(${id})`);
  assert.equal(accounts.get("connection_status"), "in.(connected,read_only)", "disconnected students are not named");
  assert.equal(accounts.get("select"), "provider_user_id,display_name");
  assert.ok(calls.every((c) => !c.init.method || c.init.method === "GET"));
});

test("a database problem or an invalid ID leaves names out but never breaks the list", async (t) => {
  const calls = database(t, { fail: true });
  assert.equal((await kyuStudentNames("11", ["101"])).size, 0);
  calls.length = 0;
  assert.equal((await kyuStudentNames("11)&select=*", ["101"])).size, 0);
  assert.equal((await kyuStudentNames("11", ["me", "1),id.not.is.null"])).size, 0);
  assert.equal(calls.length, 0, "unsafe IDs never reach the database");
});

const rows = [{ studentId: "1", id: "a" }, { studentId: "2", id: "b" }];
const noKyu = async () => new Map();

test("Google's class list comes first, and Kyu fills in only the names that are missing", async () => {
  const asked = [];
  const result = await nameSubmissions(rows, {
    google: new Map([["1", "From Google"]]), canReadNames: true,
    kyu: async (ids) => { asked.push(...ids); return new Map([["1", "Wrong"], ["2", "From Kyu"]]); },
  });
  assert.deepEqual(asked, ["2"]);
  assert.deepEqual(result.submissions.map((r) => r.studentName), ["From Google", "From Kyu"]);
  assert.equal(result.names, "shared");
});

test("the professor is asked for permission only while someone is still unnamed", async () => {
  const named = (m) => ({ google: null, canReadNames: false, kyu: async () => new Map(m) });
  const all = await nameSubmissions(rows, named([["1", "Mia"], ["2", "Leo"]]));
  assert.equal(all.names, "shared");
  const some = await nameSubmissions(rows, named([["1", "Mia"]]));
  assert.equal(some.names, "permission");
  assert.deepEqual(some.submissions.map((r) => r.studentName), ["Mia", null]);
  assert.equal((await nameSubmissions(rows, { google: null, canReadNames: true, kyu: noKyu })).names, "unavailable");
  assert.equal((await nameSubmissions([], { google: null, canReadNames: false, kyu: () => assert.fail("nobody to look up") })).names, "permission");
});

test("names are looked up only after Google confirms the professor teaches the class", async () => {
  const source = (await readFile("src/server/integrations/google-classroom/teacher-submissions.ts", "utf8")).replace(/\r\n/g, "\n");
  for (const name of ["listClassroomTeacherSubmissions", "listClassroomCourseSubmissions"]) {
    const body = source.slice(source.indexOf(`export async function ${name}`)).split("\nexport ")[0];
    const check = Math.max(body.indexOf("await teacherTarget("), body.indexOf("await requireNativeTeacher("));
    assert.ok(check > 0 && check < body.indexOf("withStudentNames("), name);
  }
  const target = source.slice(source.indexOf("async function teacherTarget")).split("\n}\n")[0];
  assert.match(target, /await Promise\.all\(\[[^\]]*requireNativeTeacher\(provider, courseId, grant\.sub\)/, "the activity list waits for Google to confirm");
});

test("professors can allow names from Home, the class page and the activity page", async () => {
  for (const file of ["teacher-home-view", "teacher-classroom-view", "activity-submissions-view"]) {
    assert.match(await readFile(`src/components/teaching/${file}.tsx`, "utf8"), /<StudentNamesNotice/, file);
  }
});

import assert from "node:assert/strict";

const base = "http://127.0.0.1:3473";
const fixture = "http://127.0.0.1:3474";
const timeout = () => AbortSignal.timeout(30000);
const marker = (await (await fetch(fixture + "/_sandbox", { signal:timeout() })).json()).accounts;
const students = await Promise.all(marker.map(async row => {
  const response = await fetch(fixture + "/auth/v1/token?grant_type=password", {
    method:"POST", headers:{"Content-Type":"application/json"}, signal:timeout(),
    body:JSON.stringify({ email:row.email, password:"Stage3SandboxOnly" }),
  });
  assert.equal(response.status, 200);
  const session = await response.json();
  const cookie = "sb-127-auth-token=base64-" + Buffer.from(JSON.stringify(session)).toString("base64url");
  return { ...row, cookie, list:"/api/lectures/" + row.course };
}));
const [instructor, a, b, outside] = students;

async function call(actor, path, body) {
  const response = await fetch(base + path, {
    method:body ? "POST" : "GET", signal:timeout(),
    headers:{ "X-Kyu-Student":actor.id, Cookie:actor.cookie, Origin:base, ...(body ? {"Content-Type":"application/json"} : {}) },
    body:body ? JSON.stringify(body) : undefined, redirect:"manual",
  });
  assert.match(response.headers.get("content-type") ?? "",/application\/json/, path);
  const payload = await response.json();
  return { status: response.status, data: payload.data, code: payload.error?.code };
}

const initial = await call(instructor,instructor.list);
assert.equal(initial.status,200,JSON.stringify(initial));
assert.ok(initial.data.canPublish);
const draft = { title:"Routing workshop HTTP check", date:"2026-12-09", start:"10:00", end:"11:00", meetUrl:"https://meet.google.com/abc-defg-hij" };
assert.equal((await call(instructor,instructor.list,{...draft,meetUrl:"https://meet.google.com.example/abc-defg-hij"})).status,400);
assert.equal((await call(a,a.list,draft)).status,404);
const published = await call(instructor,instructor.list,draft);
assert.equal(published.status,200,JSON.stringify(published));
const id = published.data.id;
const detail = actor => actor.list + "/" + id;
const aView = await call(a,detail(a));
const bView = await call(b,detail(b));
assert.equal(aView.data.lecture.id,id);
assert.equal(bView.data.lecture.meet_url,draft.meetUrl);
assert.equal(aView.data.canManage,false);
assert.equal((await call(outside,detail(outside))).status,404);
assert.equal((await call(a,detail(instructor))).status,404);
assert.equal((await call(a,detail(a),{action:"edit",...draft})).status,404);
assert.equal((await call(instructor,detail(instructor),{action:"edit",...draft,title:"Updated routing workshop"})).status,200);
assert.equal((await call(b,detail(b))).data.lecture.title,"Updated routing workshop");
assert.equal((await call(instructor,detail(instructor),{action:"start",source:"microphone",noticeAccepted:false})).status,400);
assert.equal((await call(instructor,detail(instructor),{action:"start",source:"microphone",noticeAccepted:true,publisher:crypto.randomUUID()})).status,409);
const wrongOrigin = await fetch(base + detail(instructor),{
  method:"POST", signal:timeout(), headers:{ "X-Kyu-Student":instructor.id, Cookie:instructor.cookie, Origin:"http://127.0.0.1:3999","Content-Type":"application/json"},
  body:JSON.stringify({ action:"cancel" }),
});
assert.equal(wrongOrigin.status,400);
const note = await call(a,detail(a),{ action:"notes", body:"Review route summarization before the lab." });
assert.equal(note.status,200);
assert.equal((await call(a,detail(a))).data.note.body,note.data.body);
assert.equal((await call(b,detail(b))).data.note,null);
assert.equal((await call(a,detail(a),{action:"bookmark",id:crypto.randomUUID(),text:"Review route summarization"})).status,200);
assert.equal((await call(a,detail(a))).data.bookmarks.length,1);
assert.equal((await call(b,detail(b))).data.bookmarks.length,0);
assert.equal((await call(a,detail(a),{action:"summary"})).status,409);
assert.equal((await call(instructor,detail(instructor),{action:"cancel"})).status,200);
assert.equal((await call(b,detail(b))).status,404);
process.stdout.write("Stage 3 sandbox HTTP passed: create, validate, list, read, deny, edit, disabled capture, wrong origin, private notes/bookmarks, cancel.\n");

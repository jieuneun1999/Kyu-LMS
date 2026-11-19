import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { pcmWav } from "../../src/server/lectures/audio.ts";

const base = "http://127.0.0.1:3475";
const fixture = "http://127.0.0.1:3474";
const live = process.argv.includes("--live");
const timeout = () => AbortSignal.timeout(live ? 95000 : 35000);
const localEvidence = new URL("../../docs/evidence/local/stage3/", import.meta.url);
const wav = live ? await readFile(new URL("lecture-acceptance-clip.wav", localEvidence)) : pcmWav(Buffer.alloc(32000));
const meetUrl = live ? process.env.KYU_TEST_LECTURE_MEET_URL : "https://meet.google.com/abc-defg-hij";
if (live) assert.ok(wav.length > 32000 && wav.length < 450000, "Expected one short spoken WAV clip");
assert.match(meetUrl ?? "", /^https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}$/);
const transcriptPattern = live ? /(?:most specific|longest)[\s\S]{0,35}prefix/i : /most specific matching prefix/;
const checks = [];
const accounts = (await (await fetch(fixture + "/_sandbox",{signal:timeout()})).json()).accounts;
const [teacher, studentA, studentB] = await Promise.all(accounts.slice(0,3).map(async row => {
  const session = await (await fetch(fixture + "/auth/v1/token?grant_type=password",{
    method:"POST",headers:{"Content-Type":"application/json"},signal:timeout(),
    body:JSON.stringify({email:row.email,password:"Stage3SandboxOnly"}),
  })).json();
  assert.ok(session.access_token);
  return {
    list:"/api/lectures/" + row.course,
    headers:{
      Cookie:"sb-127-auth-token=base64-" + Buffer.from(JSON.stringify(session)).toString("base64url"),
      Origin:base,"X-Kyu-Student":row.id,
    },
  };
}));

async function call(actor, path, command) {
  const response = await fetch(base + path,{
    method:command ? "POST" : "GET", signal:timeout(),
    headers:{...actor.headers,...(command ? {"Content-Type":"application/json"} : {})},
    body:command ? JSON.stringify(command) : undefined,redirect:"manual",
  });
  return {status:response.status,...await response.json()};
}
const created = await call(teacher,teacher.list,{
  title:"Routing Table Decisions", date:"2026-12-09", start:"10:30", end:"11:30", meetUrl,
});
assert.equal(created.status,200,JSON.stringify(created));
const id = created.data.id;
const view = actor => actor.list + "/" + id;
const started = await call(teacher,view(teacher),{action:"start",source:"upload",noticeAccepted:true,publisher:crypto.randomUUID()});
assert.equal(started.status,200,JSON.stringify(started));
const token = started.data.publisher;
const clipId = crypto.randomUUID();

async function upload(actor, bytes = wav, sequence = 1, clip = clipId) {
  const response = await fetch(base + view(actor) + "/audio",{
    method:"POST",signal:timeout(),body:bytes,
    headers:{...actor.headers,"X-Kyu-Publisher":token,"X-Kyu-Sequence":String(sequence),"X-Kyu-Clip":clip,"Content-Type":"audio/wav"},
  });
  return {status:response.status,...await response.json()};
}
try {
  assert.equal((await upload(studentA)).status,404);
  assert.equal((await upload(teacher,Buffer.from("fake wav"))).status,400);
  const saved = await upload(teacher);
  assert.equal(saved.status,200,JSON.stringify(saved));
  checks.push("transcription route saved one segment");
  assert.equal((await upload(teacher)).status,200);
  for (const student of [studentA,studentB]) {
    const result = await call(student,view(student));
    assert.equal(result.status,200,JSON.stringify(result));
    assert.equal(result.data.segments.length,1);
    assert.equal(result.data.segments[0].sequence,1);
    assert.match(result.data.segments[0].content,transcriptPattern);
    assert.equal(result.data.segments[0].source,"upload");
    assert.equal(result.data.captureLive,true);
  }
  checks.push("both students read the same spoken segment; duplicate upload left exactly one segment");
  const end = await call(teacher,view(teacher),{action:"end",publisher:token});
  assert.equal(end.status,200);
  assert.equal((await upload(teacher,wav,2,crypto.randomUUID())).status,409);
  assert.equal((await call(studentB,view(studentB))).data.captureLive,false);
  assert.equal((await call(studentA,view(studentA),{action:"summary"})).status,409);
  assert.equal((await call(studentA,view(studentA),{action:"share"})).status,404);
  assert.equal((await call(teacher,view(teacher),{action:"share"})).status,200);
  const generated = await call(studentA,view(studentA),{action:"summary"});
  assert.equal(generated.status,200,JSON.stringify(generated));
  const studentBView = await call(studentB,view(studentB));
  assert.equal(studentBView.data.lecture.meet_url, meetUrl);
  assert.match(studentBView.data.summary.model,live ? /^(?:gemini-3\.5-flash-lite|gemma-4-26b-a4b-it)$/ : /^gemini-3\.5-flash-lite$/);
  assert.deepEqual(studentBView.data.summary.citations,[1]);
  assert.match(studentBView.data.summary.content,transcriptPattern);
  checks.push("approved summary persisted with a citation to segment one; model " + studentBView.data.summary.model);
  checks.push("student lecture route returned its configured Meet URL");
  const chat = await call(studentB,"/api/ai/chat",{mode:"learn",courseId:studentB.list.split("/").at(-1),lectureId:id,question:"How is a route selected?"});
  assert.equal(chat.status,200,JSON.stringify(chat));
  assert.match(chat.data.actions[0].href,/#segment-1$/);
  checks.push("lecture assistant provided a link to segment one");
  if (live) {
    for (let i = 0; i < 19; i++) {
      const limit = await fetch(fixture + "/rest/v1/rpc/kyu_ai_knowledge", {
        method: "POST", signal: timeout(), headers: { "Content-Type": "application/json", apikey: "stage3-loopback-service-fixture" },
        body: JSON.stringify({ p_action: "rate", p_owner: accounts[2].id, p_args: {} }),
      });
      assert.equal(limit.status, 200);
      assert.equal((await limit.json()).allowed, true);
    }
    const throttled = await call(studentB,"/api/ai/chat",{mode:"learn",courseId:studentB.list.split("/").at(-1),lectureId:id,question:"How do I choose the best prefix?"});
    assert.equal(throttled.status,429);
    assert.equal(throttled.error.code,"RATE_LIMITED");
    checks.push("a subsequent study request hit the isolated Kyu limit and returned HTTP 429");
  }
} finally {
  await call(teacher,view(teacher),{action:"end",publisher:token});
  if (live) await writeFile(new URL("lecture-live-provider-result.json", localEvidence), JSON.stringify({ lectureId: id, checks, at: new Date().toISOString() }, null, 2));
}
process.stdout.write(`Stage 3 loopback audio HTTP passed with ${live ? "live OpenRouter and n8n" : "mock provider"}: ${checks.join(", ")}.\n`);

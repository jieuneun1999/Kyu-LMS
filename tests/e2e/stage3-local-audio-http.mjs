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
const begin = async (action, recording) => {
  const result = await call(teacher,view(teacher),{action,recording,source:"upload",noticeAccepted:true,publisher:crypto.randomUUID()});
  assert.equal(result.status,200,JSON.stringify(result));
  return result.data;
};
async function upload(actor, active, bytes = wav, clip = crypto.randomUUID()) {
  const response = await fetch(base + view(actor) + "/audio",{
    method:"POST",signal:timeout(),body:bytes,
    headers:{...actor.headers,"X-Kyu-Recording":active.recording,"X-Kyu-Publisher":active.publisher,"X-Kyu-Clip":clip,"Content-Type":"audio/wav"},
  });
  return {status:response.status,...await response.json()};
}
const finish = active => call(teacher,view(teacher),{action:"end",recording:active.recording,publisher:active.publisher});
let first, second, resumed;
try {
  first = await begin("start");
  assert.equal((await call(studentA,view(studentA),{action:"start",source:"upload",noticeAccepted:true,publisher:crypto.randomUUID()})).status,404);
  assert.equal((await upload(studentA,first)).status,404);
  assert.equal((await upload(teacher,first,Buffer.from("fake wav"))).status,400);
  // Wall-clock admission: a 1 s clip cannot be claimed sooner than 1 s minus the 2 s tolerance after the attempt began.
  const clipId = crypto.randomUUID();
  const saved = await upload(teacher,first,wav,clipId);
  assert.equal(saved.status,200,JSON.stringify(saved));
  const replay = await upload(teacher,first,wav,clipId);
  assert.equal(replay.status,200);
  assert.equal(replay.data.sequence,saved.data.sequence);
  checks.push("first recording saved one segment and a retried clip ID returned the same sequence without a second segment");
  for (const student of [studentA,studentB]) {
    const result = await call(student,view(student));
    assert.equal(result.status,200,JSON.stringify(result));
    assert.equal(result.data.recording.id,first.recording);
    assert.equal(result.data.segments.length,1);
    assert.match(result.data.segments[0].content,transcriptPattern);
    assert.equal(result.data.captureLive,true);
  }
  assert.equal((await finish(first)).status,200);
  assert.equal((await upload(teacher,first)).status,409);

  second = await begin("start");
  assert.notEqual(second.recording,first.recording);
  assert.equal((await upload(teacher,second)).status,200);
  assert.equal((await finish(second)).status,200);
  resumed = await begin("resume",first.recording);
  assert.equal(resumed.recording,first.recording);
  assert.equal((await upload(teacher,resumed)).status,200);
  assert.equal((await finish(resumed)).status,200);
  checks.push("one lecture and Meet link held two recordings and resume appended to the first");

  const latest = await call(studentB,view(studentB));
  assert.equal(latest.data.lecture.meet_url, meetUrl);
  assert.equal(latest.data.recordings.length,2);
  assert.equal(latest.data.recording.id,second.recording,"the most recently created recording is the default");
  const firstView = await call(studentB,view(studentB) + "?recording=" + first.recording);
  const secondView = await call(studentB,view(studentB) + "?recording=" + second.recording);
  assert.deepEqual(firstView.data.segments.map(part => part.sequence),[1,3]);
  assert.deepEqual(secondView.data.segments.map(part => part.sequence),[2]);
  assert.deepEqual(firstView.data.segments.map(part => part.offset_ms),[0,1000]);
  assert.deepEqual([firstView.data.recording.status,firstView.data.recording.attempts,firstView.data.recording.segment_count],["completed",2,2]);
  assert.equal((await call(studentB,view(studentB) + "?segment=2")).data.recording.id,second.recording);
  assert.equal((await call(studentB,view(studentB) + "?recording=" + crypto.randomUUID())).status,404);
  assert.equal((await call(studentA,view(studentA))).data.usage,null,"students never see lecture usage");
  assert.equal((await call(teacher,view(teacher))).data.usage.usedMs,3000);
  checks.push("history selection, segment links and per-recording transcripts held after refresh");

  assert.equal((await call(studentA,view(studentA),{action:"summary",recording:second.recording})).status,409);
  assert.equal((await call(studentA,view(studentA),{action:"share"})).status,404);
  assert.equal((await call(teacher,view(teacher),{action:"share"})).status,200);
  const generated = await call(studentA,view(studentA),{action:"summary",recording:second.recording});
  assert.equal(generated.status,200,JSON.stringify(generated));
  const summarized = await call(studentB,view(studentB) + "?recording=" + second.recording);
  assert.deepEqual(summarized.data.summary.citations,[2]);
  assert.equal((await call(studentB,view(studentB) + "?recording=" + first.recording)).data.summary,null,"summaries stay with one recording");
  checks.push("summary for the second recording cited only its segment");
  const chat = await call(studentB,"/api/ai/chat",{mode:"learn",courseId:studentB.list.split("/").at(-1),lectureId:id,recordingId:second.recording,question:"How is a route selected?"});
  assert.equal(chat.status,200,JSON.stringify(chat));
  assert.match(chat.data.actions[0].href,/#segment-2$/);
  checks.push("lecture assistant cited the selected recording's segment");
} finally {
  for (const active of [resumed, second, first]) if (active) await finish(active);
  if (live) await writeFile(new URL("lecture-live-provider-result.json", localEvidence), JSON.stringify({ lectureId: id, checks, at: new Date().toISOString() }, null, 2));
}
process.stdout.write(`Stage 3 loopback audio HTTP passed with ${live ? "live OpenRouter and n8n" : "mock provider"}: ${checks.join(", ")}.\n`);

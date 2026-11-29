import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { parseLectureDraft, parseLectureSchedule } from "../../src/features/lectures/domain.ts";
import { buildSummaryPassages, coversTranscript, SUMMARY_PASSAGE_CHARS, SUMMARY_QUERY, summaryParts } from "../../src/features/lectures/summary-passages.ts";
import { authorizationRequest } from "../../src/server/integrations/google-classroom/oauth.ts";
import { MEET_SPACE_CREATE_SCOPE } from "../../src/server/integrations/google-classroom/scopes.ts";
import { createMeetSpace, draftHash, MeetCreateError } from "../../src/server/lectures/meet.ts";

const source = path => readFile(new URL("../../" + path, import.meta.url), "utf8");
const segment = (sequence, content, offset = (sequence - 1) * 25000) => ({ sequence, offset_ms: offset, duration_ms: 25000, content, source: "microphone", model: "openai/whisper-large-v3-turbo" });

test("the schedule validates without a Meet link, and the manual-link contract is unchanged", () => {
  const draft = { title: " Graph theory ", date: "2026-12-01", start: "09:00", end: "10:30" };
  assert.deepEqual(parseLectureSchedule(draft), {
    input: { title: "Graph theory", date: "2026-12-01", start: "09:00", end: "10:30" },
    title: "Graph theory", starts_at: "2026-12-01T01:00:00.000Z", ends_at: "2026-12-01T02:30:00.000Z",
  });
  assert.equal(parseLectureSchedule({ ...draft, end: "08:00" }), null);
  assert.equal(parseLectureDraft(draft), null, "a manual publish still needs a valid link");
  assert.equal(parseLectureDraft({ ...draft, meetUrl: "https://meet.google.com/abc-defg-hij" }).meet_url, "https://meet.google.com/abc-defg-hij");
  assert.equal(draftHash("c", { ...draft, title: "Graph theory" }), draftHash("c", { ...draft, title: "Graph theory " }));
  assert.notEqual(draftHash("c", draft), draftHash("c", { ...draft, start: "09:30" }));
});

test("Meet consent asks only for the Meet scope and keeps earlier grants", () => {
  const request = authorizationRequest({ clientId: "client", clientSecret: "secret", redirectUri: "https://kyu.example/api/connections/google/callback" },
    "meet", { loginHint: "prof@example.edu", existingScopes: ["openid"] });
  const url = new URL(request.url);
  assert.deepEqual(url.searchParams.get("scope").split(" "), ["openid", MEET_SPACE_CREATE_SCOPE]);
  assert.equal(url.searchParams.get("include_granted_scopes"), "true");
  assert.equal(url.searchParams.get("login_hint"), "prof@example.edu");
  const read = new URL(authorizationRequest({ clientId: "c", clientSecret: "s", redirectUri: "https://k.example/cb" }, "read").url);
  assert.ok(!read.searchParams.get("scope").includes("meetings"), "students and normal connections are never asked for Meet");
});

test("Meet creation validates Google's response and reports failures without raw payloads", async () => {
  let seen;
  const space = await createMeetSpace("token", async (url, options) => {
    seen = { url: String(url), options };
    return Response.json({ name: "spaces/jQCFfuBOdN5z", meetingUri: "https://meet.google.com/abc-mnop-xyz", meetingCode: "abc-mnop-xyz" });
  });
  assert.deepEqual(space, { name: "spaces/jQCFfuBOdN5z", meetingUri: "https://meet.google.com/abc-mnop-xyz" });
  assert.equal(seen.url, "https://meet.googleapis.com/v2/spaces");
  assert.equal(seen.options.method, "POST");
  assert.equal(seen.options.headers.Authorization, "Bearer token");
  assert.equal(seen.options.redirect, "error");

  const reason = async (respond) => {
    try { await createMeetSpace("token", respond); } catch (error) { assert.ok(error instanceof MeetCreateError); return error.reason; }
    assert.fail("expected a failure");
  };
  const status = (code, body = {}) => async () => Response.json(body, { status: code });
  assert.equal(await reason(status(401)), "reconnect");
  assert.equal(await reason(status(429)), "quota");
  assert.equal(await reason(status(403, { error: { message: "Google Meet API has not been used", details: [{ reason: "SERVICE_DISABLED" }] } })), "disabled");
  assert.equal(await reason(status(403, { error: { details: [{ reason: "ACCESS_TOKEN_SCOPE_INSUFFICIENT" }] } })), "reconnect");
  assert.equal(await reason(status(403, { error: { status: "PERMISSION_DENIED" } })), "ineligible");
  assert.equal(await reason(status(503)), "uncertain", "a server error may have created a space");
  assert.equal(await reason(async () => { throw new TypeError("network"); }), "uncertain", "a lost response is never retried blindly");
  for (const body of [
    { name: "spaces/x", meetingUri: "https://evil.example/abc-mnop-xyz" },
    { name: "spaces/x", meetingUri: "https://meet.google.com/abc-mnop-xyz", meetingCode: "zzz-zzzz-zzz" },
    { meetingUri: "https://meet.google.com/abc-mnop-xyz" },
  ]) assert.equal(await reason(async () => Response.json(body)), "uncertain", "an unusable link is never stored");
});

test("summaries use the whole transcript in time order, within the relay's limits", () => {
  const short = [segment(2, "Then we proved it by induction."), segment(1, "Today: graphs and trees.")];
  const built = buildSummaryPassages(short);
  assert.equal(built.coverage, "full");
  assert.deepEqual(built.starts, [1, 2]);
  assert.match(built.passages[0].text, /^\[00:00:00\] Today: graphs and trees\.$/);
  assert.ok(SUMMARY_QUERY.length <= 1500);

  const lecture = Array.from({ length: 36 }, (_, i) => segment(i + 1, "Point " + (i + 1) + " " + "about spanning trees ".repeat(18)));
  const full = buildSummaryPassages(lecture);
  assert.equal(full.coverage, "full");
  assert.equal(full.passages.length, 5);
  assert.deepEqual(full.passages.map(p => p.source), [1, 2, 3, 4, 5]);
  const joined = full.passages.map(p => p.text).join("\n");
  for (let i = 1; i <= 36; i++) assert.ok(joined.includes("Point " + i + " "), "segment " + i + " is included");
  assert.ok(full.passages.every(p => p.text.length <= SUMMARY_PASSAGE_CHARS));
  assert.deepEqual(full.starts, [...full.starts].sort((a, b) => a - b));

  const giantLast = [...Array.from({ length: 9 }, (_, i) => segment(i + 1, "Short point " + (i + 1) + ".")), segment(10, "y".repeat(8000))];
  const capped = buildSummaryPassages(giantLast);
  assert.equal(capped.coverage, "full", "one very long clip is capped, not a reason to drop the rest");
  for (let i = 1; i <= 9; i++) assert.ok(capped.passages.some(p => p.text.includes("Short point " + i + ".")));
  assert.ok(capped.passages.every(p => p.text.length <= SUMMARY_PASSAGE_CHARS));

  const nearCap = Array.from({ length: 9 }, (_, i) => segment(i + 1, "z".repeat(i === 0 ? 7000 : 3000)));
  const fitted = buildSummaryPassages(nearCap);
  assert.equal(fitted.coverage, "full", "a transcript that fits five passages is never sampled");
  assert.ok(fitted.passages.length <= 5 && fitted.passages.every(p => p.text.length <= SUMMARY_PASSAGE_CHARS));

  const huge = Array.from({ length: 360 }, (_, i) => segment(i + 1, "x".repeat(400)));
  const sampled = buildSummaryPassages(huge);
  assert.equal(sampled.coverage, "sampled", "an oversized transcript is labelled, not silently truncated");
  assert.ok(sampled.passages.every(p => p.text.length <= SUMMARY_PASSAGE_CHARS));
});

test("a summary that skips parts of the lecture is refused before it is saved", () => {
  assert.equal(coversTranscript(1, [1]), true);
  assert.equal(coversTranscript(3, [1, 3]), false, "a short lecture must cite every part");
  assert.equal(coversTranscript(5, [1, 2, 3, 4]), true, "one filler part in five is allowed");
  assert.equal(coversTranscript(5, [1, 1, 2, 5]), false, "repeated markers do not count as coverage");
  assert.equal(coversTranscript(5, [1, 2, 3, 9]), false, "an out-of-range marker does not count");
});

test("summaries ask the relay for its summary mode, and the guardrail runs before saving", async () => {
  const study = await source("src/server/lectures/study.ts");
  assert.match(study, /mode: "summary", query: SUMMARY_QUERY/);
  assert.ok(study.indexOf("coversTranscript(") < study.indexOf('.update({\n      content: answer.content'), "coverage is checked before the summary is stored");
});

test("a summary splits into words and passage markers without losing or reordering text", () => {
  const text = "Overview\nSpanning trees cover every vertex [1]. Kruskal adds edges [2][3], and decides sides.";
  const parts = summaryParts(text);
  assert.equal(parts.map(part => part.text).join(""), text, "every character survives in order");
  assert.deepEqual(parts.filter(part => part.kind === "cite").map(part => part.passage), [1, 2, 3]);
  assert.ok(parts.some(part => part.kind === "word" && part.text === "decides"), "letters like d and s never split a word");
  assert.ok(parts.every(part => part.kind !== "word" || !/\s/.test(part.text)));
});

test("summary mutations are instructor-only on the server, and drafts never reach students", async () => {
  const route = await source("src/app/api/lectures/[courseId]/[lectureId]/route.ts");
  const guard = route.indexOf("if (!access.canManage) throw lectureMissing();");
  assert.ok(guard > 0 && guard < route.indexOf('data.action === "summary"'), "the summary actions sit behind the instructor check");
  const repository = await source("src/server/lectures/repository.ts");
  assert.match(repository, /saved\.published_at \|\| access\.canManage/);
  const study = await source("src/server/lectures/study.ts");
  assert.match(study, /requested_by: scope\.owner/);
  assert.doesNotMatch(study.slice(study.indexOf("async function summaryTranscript")), /ai_shared/, "summaries do not depend on student study sharing");
});

test("recorded lectures can be renamed but not cancelled, and the route sends only the title", async () => {
  const list = await source("src/components/lectures/lecture-list.tsx");
  assert.match(list, /const canCancel = canManage && !record\?\.recorded;/);
  assert.doesNotMatch(list, /record\.status === "published" &&\s*!record\.recorded/, "recording no longer hides editing");
  assert.match(list, /editing\?\.recorded\) return hold\(path \+ "\/" \+ editing\.id, \{ title: fields\.title, action: "rename" \}\)/);
  const route = await source("src/app/api/lectures/[courseId]/[lectureId]/route.ts");
  assert.match(route, /p_title: action === "rename" \? title : draft\?\.title/);
});

test("a recording with no lecture content gets a clear answer instead of a retry prompt", async () => {
  const study = await source("src/server/lectures/study.ts");
  const declined = study.indexOf("if (answer.outcome) throw lectureConflict(");
  assert.ok(declined > 0 && declined < study.indexOf("coversTranscript("), "a declined summary is explained before any other check");
  assert.match(study, /doesn’t have lecture content to summarize yet/);
  const relay = await source("src/server/ai/n8n-answer.ts");
  assert.match(relay, /citations: \[\], outcome: "insufficient" \}/);
});

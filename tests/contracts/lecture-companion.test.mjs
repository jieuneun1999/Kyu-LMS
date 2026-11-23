import assert from "node:assert/strict";
import test from "node:test";
import { spawnSync } from "node:child_process";
import { safeMeetUrl } from "../../src/features/lectures/meet-link.ts";
import { elapsedTime, parseLectureDraft } from "../../src/features/lectures/domain.ts";
import { getLineAtCaret, insertTimestampAtCaret, toggleBulletAtLine } from "../../src/features/lectures/companion-logic.ts";
import { decodeLectureClip, pcmWav } from "../../src/server/lectures/audio.ts";
import { openRouterTranscriber } from "../../src/server/lectures/openrouter-transcribe.ts";
import { lectureSttConfig } from "../../src/server/lectures/stt-config.ts";

test("accepts only direct Google Meet meeting codes and canonicalizes trailing slash", () => {
  assert.equal(safeMeetUrl("https://meet.google.com/abc-defg-hij/"), "https://meet.google.com/abc-defg-hij");
  for (const raw of [
    "http://meet.google.com/abc-defg-hij", "https://meet.google.com:444/abc-defg-hij",
    "https://user@meet.google.com/abc-defg-hij", "https://meet.google.com.example/abc-defg-hij",
    "https://meet.google.com/landing", "https://meet.google.com/abc-defg-hij?next=external",
    "https://www.google.com/url?q=https://meet.google.com/abc-defg-hij", "javascript:alert(1)", null,
  ]) assert.equal(safeMeetUrl(raw), null);
});

test("Manila scheduling stores UTC and rejects rollover dates and reversed intervals", () => {
  const draft = { title: "Routing Lab", meetUrl: "https://meet.google.com/abc-defg-hij", date: "2026-11-25", start: "10:15", end: "11:00" };
  assert.deepEqual(parseLectureDraft(draft), {
    title: "Routing Lab", meet_url: draft.meetUrl, starts_at: "2026-11-25T02:15:00.000Z", ends_at: "2026-11-25T03:00:00.000Z",
  });
  assert.equal(parseLectureDraft({ ...draft, date: "2026-02-30" }), null);
  assert.equal(parseLectureDraft({ ...draft, end: "09:00" }), null);
  assert.equal(elapsedTime(64200), "00:01:04");
});

test("notes editor commands preserve cursor placement", () => {
  const base = "First line\n• Second line\nThird";
  assert.deepEqual(getLineAtCaret(base, 14), { start: 11, end: 24, text: "• Second line" });
  assert.equal(toggleBulletAtLine(base, 14)?.next, "First line\nSecond line\nThird");
  assert.equal(insertTimestampAtCaret("Hello world", 5, "10:15 AM").next, "Hello[10:15 AM]  world");
});

test("bounded canonical PCM uploads work without starting FFmpeg", async () => {
  const prior = process.env.PATH;
  process.env.PATH = "";
  try {
    const clip = pcmWav(Buffer.alloc(32000));
    const signal = new AbortController().signal;
    const decoded = await decodeLectureClip(clip, 2, signal);
    assert.equal(decoded.durationMs, 1000);
    assert.deepEqual(decoded.wav, clip);
    await assert.rejects(decodeLectureClip(pcmWav(Buffer.alloc(96000)), 2, signal), /duration/);
  } finally {
    if (prior === undefined) delete process.env.PATH;
    else process.env.PATH = prior;
  }
});

test("decoder measures actual WAV and standalone Opus WebM audio, and rejects forged or long input", async t => {
  const ffmpeg = spawnSync("ffmpeg", ["-version"], { windowsHide: true });
  if (ffmpeg.error?.code === "ENOENT") return t.skip("Install FFmpeg to run the audio decoder acceptance check");
  assert.equal(ffmpeg.status, 0);
  const tone = pcmWav(Buffer.alloc(32000));
  const signal = new AbortController().signal;
  const wav = await decodeLectureClip(tone, 2, signal);
  assert.equal(wav.durationMs, 1000);
  const webm = spawnSync("ffmpeg", ["-v","error","-f","wav","-i","pipe:0","-c:a","libopus","-f","webm","pipe:1"], { input: tone, windowsHide: true });
  assert.equal(webm.status, 0, webm.stderr.toString());
  assert.equal((await decodeLectureClip(webm.stdout, 2, signal)).durationMs, 1000);
  await assert.rejects(decodeLectureClip(Buffer.from("RIFF____WAVEunsupported"), 2, signal));
  await assert.rejects(decodeLectureClip(pcmWav(Buffer.alloc(96000)), 2, signal), /duration/);
});

test("OpenRouter adapter is off by default, sends WAV via STT with no language override, and validates its receipt", async () => {
  const signal = new AbortController().signal;
  const wav = Buffer.from("unit test wav");
  let calls = 0;
  const config = lectureSttConfig({ KYU_LECTURE_STT_ENABLED:"true", OPENROUTER_API_KEY:"test-only" });
  await assert.rejects(openRouterTranscriber(lectureSttConfig({}), async () => { calls++; })(wav, signal), /disabled/);
  assert.equal(calls, 0);
  const transport = async (url, init) => {
    calls++;
    assert.equal(url, "https://openrouter.ai/api/v1/audio/transcriptions");
    assert.equal(init.headers.Authorization, "Bearer test-only");
    assert.deepEqual(JSON.parse(init.body), {
      model:"openai/whisper-large-v3-turbo", input_audio:{ format:"wav",data:wav.toString("base64") },
      provider:{ data_collection:"deny" },
    });
    return Response.json({ text:"Isang halimbawa ng routing.", usage:{ seconds:16,cost:0.00005 } }, { headers:{ "x-generation-id":"receipt-test" } });
  };
  assert.deepEqual(await openRouterTranscriber(config, transport)(wav, signal), {
    content:"Isang halimbawa ng routing.", seconds:16, cost:0.00005, generation:"receipt-test",
  });
  assert.equal(calls, 1);
  for (const [status, error] of [[402, /credit/], [429, /rate limiting/]]) {
    await assert.rejects(openRouterTranscriber(config, async () => Response.json({ text:" " }, { status }))(wav, signal), error);
  }
  const silent = await openRouterTranscriber(config, async () => Response.json({ text:" ", usage:{ seconds:12, cost:0.00004 } }))(wav, signal);
  assert.deepEqual([silent.content, silent.cost], ["", 0.00004], "silence keeps its provider receipt");
  assert.throws(() => lectureSttConfig({ KYU_LECTURE_CLIP_SECONDS:"4000" }), /Invalid/);
});

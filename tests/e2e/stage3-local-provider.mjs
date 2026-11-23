import assert from "node:assert/strict";

const enabled = process.env.NEXT_PUBLIC_SITE_URL === "http://127.0.0.1:3475" &&
  process.env.NEXT_PUBLIC_SUPABASE_URL === "http://127.0.0.1:3474" &&
  process.env.OPENROUTER_API_KEY === "stage3-loopback-audio-fixture";
if (!enabled) throw new Error("Stage 3 provider test transport requires the isolated loopback preview.");
const realFetch = globalThis.fetch.bind(globalThis);
let requests = 0;
globalThis.fetch = async (input, options) => {
  const url = new URL(input instanceof Request ? input.url : input);
  if (url.hostname === "openrouter.ai") {
    assert.equal(url.href, "https://openrouter.ai/api/v1/audio/transcriptions");
    assert.equal(options.method, "POST");
    assert.equal(new Headers(options.headers).get("authorization"), "Bearer stage3-loopback-audio-fixture");
    const body = JSON.parse(options.body);
    assert.equal(body.model,"openai/whisper-large-v3-turbo");
    assert.equal(body.input_audio?.format,"wav");
    const wav = Buffer.from(body.input_audio.data,"base64");
    assert.equal(wav.toString("ascii",0,4),"RIFF");
    assert.ok(wav.readUInt32LE(40) > 0 && wav.readUInt32LE(40) <= 30 * 32000);
    options.signal.throwIfAborted();
    return Response.json({
      text:"Isolated test transcript. A router selects the most specific matching prefix.",
      usage:{ seconds:1,cost:0.000003 },
    },{headers:{ "X-Generation-Id":"isolated-provider-" + (++requests) }});
  }
  if (url.origin === "http://127.0.0.1:3474" && url.pathname === "/rest/v1/rpc/kyu_ai_knowledge") {
    assert.equal(JSON.parse(options.body).p_action, "rate");
    return Response.json({ allowed:true });
  }
  if (url.href === "http://127.0.0.1:3474/stage3-fixture-answer") {
    assert.equal(new Headers(options.headers).get("x-kyu-assistant-token"), "stage3-isolated-study-test-token-only");
    const body = JSON.parse(options.body);
    assert.equal(body.mode, "learn");
    assert.equal(body.passages.length, 1);
    assert.match(body.passages[0].text,/most specific matching prefix/);
    assert.ok(!body.previous);
    return Response.json({
      content:"Isolated study response. Use the most specific matching prefix [1].",
      model:"gemini-3.5-flash-lite",
    });
  }
  if (!["127.0.0.1", "localhost"].includes(url.hostname)) throw Error("Network outside the Stage 3 test fixture");
  return realFetch(input,options);
};

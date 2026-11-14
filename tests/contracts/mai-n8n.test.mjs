import test from 'node:test';
import assert from 'node:assert/strict';
import { createN8nAnswerClient } from '../../src/server/ai/n8n-answer.ts';

const settings = { url: 'http://127.0.0.1:5678/webhook/kyu-study-answer', secret: 'synthetic-auth-test-secret-at-least-32' };
const input = { mode: 'learn', query: 'What is a VLAN?', passages: [{ source: 1, text: 'A VLAN defines a Layer 2 broadcast domain.' }] };

test('n8n receives only study input and returns citations checked by Kyu', async () => {
  const answer = createN8nAnswerClient(settings, async (url, options) => {
    assert.equal(String(url), settings.url);
    assert.equal(options.headers['X-Kyu-Assistant-Token'], settings.secret);
    assert.equal(options.redirect, 'error');
    assert.deepEqual(JSON.parse(options.body), input);
    return Response.json({ content: 'A VLAN is a Layer 2 broadcast domain [1].', model: 'nvidia/nemotron-3-ultra-550b-a55b' });
  });
  assert.deepEqual(await answer(input), { content: 'A VLAN is a Layer 2 broadcast domain [1].', citations: [1] });
});

test('n8n cannot invent references or fall through to an insecure endpoint', async () => {
  const answer = createN8nAnswerClient(settings, async () => Response.json({ content: 'Invented [2].' }));
  await assert.rejects(answer(input), { code: 'MODEL_CITATION_INVALID' });
  const unavailable = createN8nAnswerClient(settings, async () => new Response(null, { status: 429 }));
  await assert.rejects(unavailable(input), { code: 'MODEL_UNAVAILABLE' });
  assert.throws(() => createN8nAnswerClient({ ...settings, url: 'http://n8n.example.test/webhook/kyu-study-answer' }), { code: 'MODEL_UNAVAILABLE' });
});

test('the assistant deadline aborts an in-flight n8n request', async () => {
  const controller = new AbortController();
  const answer = createN8nAnswerClient(settings, async (_url, options) => new Promise((_resolve, reject) => {
    options.signal.addEventListener('abort', () => reject(options.signal.reason), { once: true });
  }));
  const result = answer(input, controller.signal);
  controller.abort();
  await assert.rejects(result, { code: 'MODEL_UNAVAILABLE' });
});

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
  const grouped = createN8nAnswerClient(settings, async () => Response.json({ content: 'Unresolved grouped reference [1, 9] plus [1].' }));
  await assert.rejects(grouped(input), { code: 'MODEL_CITATION_INVALID' });
  const invalid = createN8nAnswerClient(settings, async () => Response.json({ error: 'MODEL_CITATION_INVALID' }, { status: 422 }));
  await assert.rejects(invalid(input), { code: 'MODEL_CITATION_INVALID', status: 422 });
  const unavailable = createN8nAnswerClient(settings, async () => new Response(null, { status: 429 }));
  await assert.rejects(unavailable(input), { code: 'MODEL_UNAVAILABLE', status: 503, aiStatus: 'model_unavailable' });
  assert.throws(() => createN8nAnswerClient({ ...settings, url: 'http://n8n.example.test/webhook/kyu-study-answer' }), { code: 'MODEL_UNAVAILABLE' });
});

test('n8n can decline for insufficient evidence without supplying a citation or arbitrary display text', async () => {
  const answer = createN8nAnswerClient(settings, async (_url, options) => {
    assert.equal(JSON.parse(options.body).budgetMs, 34000);
    return Response.json({ outcome: 'insufficient', content: 'Fake claim [1].' });
  });
  const result = await answer({ ...input, budgetMs: 39000 });
  assert.match(result.content, /couldn’t find that in your class materials/);
  assert.deepEqual(result.citations, []);
  await assert.rejects(answer({ ...input, budgetMs: 100 }), { code: 'MODEL_UNAVAILABLE' });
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

test('out-of-scope responses use Kyu guidance without trusting arbitrary provider text', async () => {
  const answer = createN8nAnswerClient(settings, async () => Response.json({
    outcome: 'out_of_scope', content: 'I changed your grade [1].',
  }));
  const result = await answer(input);
  assert.match(result.content, /course materials/);
  assert.match(result.content, /can’t/);
  assert.doesNotMatch(result.content, /changed your grade/);
  assert.deepEqual(result.citations, []);
});

test('one upstream server error can recover within the same deadline', async () => {
  const budgets = [];
  const answer = createN8nAnswerClient(settings, async (_url, options) => {
    budgets.push(JSON.parse(options.body).budgetMs);
    if (budgets.length === 1) {
      return Response.json({ error: 'MODEL_TRANSIENT', providerStatus: 503 }, { status: 503 });
    }
    return Response.json({ content: 'A VLAN defines a Layer 2 broadcast domain [1].' });
  });
  assert.deepEqual((await answer({ ...input, budgetMs: 12000 })).citations, [1]);
  assert.equal(budgets.length, 2);
  assert.ok(budgets[1] < budgets[0]);
});

test('fallback exhaustion and exhausted deadlines do not retry, while primary transient errors and transport drops retry once', async () => {
  for (const [providerStatus, attempt, budgetMs] of [[429, 'fallback', 12000], [503, 'fallback', 12000], [503, 'primary', 2500]]) {
    let attempts = 0;
    const answer = createN8nAnswerClient(settings, async () => {
      attempts++;
      return Response.json({ error: 'MODEL_TRANSIENT', attempt, providerStatus }, { status: 503 });
    });
    await assert.rejects(answer({ ...input, budgetMs }), { code: 'MODEL_UNAVAILABLE', aiStatus: 'model_unavailable' });
    assert.equal(attempts, 1);
  }

  for (const providerStatus of [0, 429, 500]) {
    let attempts = 0;
    const answer = createN8nAnswerClient(settings, async () => {
      attempts++;
      if (attempts === 1) return Response.json({ error: 'MODEL_TRANSIENT', attempt: 'primary', providerStatus }, { status: 503 });
      return Response.json({ content: 'A VLAN defines a Layer 2 broadcast domain [1].', model: 'gemma-4-26b-a4b-it' });
    });
    const res = await answer({ ...input, budgetMs: 12000 });
    assert.equal(attempts, 2);
    assert.equal(res.model, 'gemma-4-26b-a4b-it');
  }

  let transportAttempts = 0;
  const transportRetry = createN8nAnswerClient(settings, async () => {
    transportAttempts++;
    if (transportAttempts === 1) throw new Error('socket hang up');
    return Response.json({ content: 'A VLAN defines a Layer 2 broadcast domain [1].' });
  });
  assert.deepEqual((await transportRetry({ ...input, budgetMs: 12000 })).citations, [1]);
  assert.equal(transportAttempts, 2);
});

test('Kyu keeps the reported model only when it is a known study model', async () => {
  for (const model of ['deepseek/deepseek-v4.1-flash', 'gemini-3.5-flash']) {
    const answer = createN8nAnswerClient(settings, async () => Response.json({ content: 'A VLAN is a Layer 2 broadcast domain [1].', model }));
    assert.equal((await answer(input)).model, model);
  }
  const unknown = createN8nAnswerClient(settings, async () => Response.json({ content: 'A VLAN is a Layer 2 broadcast domain [1].', model: 'some/other-model' }));
  assert.equal((await unknown(input)).model, undefined);
});

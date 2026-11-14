import assert from 'node:assert/strict';
import test from 'node:test';
import { createNvidiaEmbedder } from '../../src/server/ai/embeddings.ts';

test('NVIDIA uses the approved host and distinct passage/query modes in the same vector space', async () => {
  const requests = [];
  const config = { baseUrl: 'https://integrate.api.nvidia.com/v1', model: 'nvidia/nemotron-3-embed-1b',
    dimensions: 2048, apiKey: 'unit-test-only' };
  const adapter = createNvidiaEmbedder(config, async (url, options) => {
    requests.push({ url: String(url), body: JSON.parse(options.body), authorization: options.headers.Authorization });
    const v = i => [i + 1, ...Array(2047).fill(0)];
    return Response.json({ model: config.model, data: JSON.parse(options.body).input.map((_, i) => ({ index: i, embedding: v(i) })).reverse(),
      usage: { prompt_tokens: 13 } });
  });
  assert.equal((await adapter.embed(['first', 'second'], 'passage')).vectors[0][0], 1);
  assert.equal((await adapter.embed(['why?'], 'query')).promptTokens, 13);
  assert.equal(requests[0].url, 'https://integrate.api.nvidia.com/v1/embeddings');
  assert.equal(requests[0].authorization, 'Bearer unit-test-only');
  assert.deepEqual(requests.map(r => r.body.input_type), ['passage', 'query']);
  assert.ok(requests.every(r => r.body.truncate === 'NONE' && r.body.dimensions === undefined));
  assert.throws(() => createNvidiaEmbedder({ ...config, baseUrl: 'https://example.test/v1' }), /EMBEDDING_CONFIG/);
  const broken = createNvidiaEmbedder(config, async () => Response.json({ model: config.model, data: [{ index: 0, embedding: [1] }] }));
  await assert.rejects(broken.embed(['first'], 'passage'), /EMBEDDING_INVALID/);
});

test('rate limits do not trigger unbounded retries and auth failures are not retried', async () => {
  const config = { baseUrl: 'https://integrate.api.nvidia.com/v1', model: 'nvidia/nemotron-3-embed-1b',
    dimensions: 2048, apiKey: 'unit-test-only' };
  let calls = 0;
  const limited = createNvidiaEmbedder(config, async () => {
    calls++;
    return new Response('', { status: 429, headers: { 'Retry-After': '30' } });
  });
  await assert.rejects(limited.embed(['synthetic'], 'query'), /EMBEDDING_RATE_LIMIT/);
  assert.equal(calls, 1);
  const unauthorized = createNvidiaEmbedder(config, async () => { calls++; return new Response('', { status: 401 }); });
  await assert.rejects(unauthorized.embed(['synthetic'], 'passage'), /EMBEDDING_AUTH/);
  assert.equal(calls, 2);
  await assert.rejects(limited.embed(['x'.repeat(4001)], 'passage'), /EMBEDDING_INPUT_LIMIT/);
  assert.equal(calls, 2);
});

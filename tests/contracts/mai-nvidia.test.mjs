import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CANONICAL_EMBEDDING_IDENTITY,
  createNvidiaEmbedder,
  nvidiaEmbedder,
} from '../../src/server/ai/embeddings.ts';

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

test('the local n8n relay defaults to NVIDIA 3.5 2048d and rejects external relay URLs', async () => {
  const original = Object.fromEntries(['NVIDIA_EMBEDDING_ENABLED', 'NVIDIA_API_KEY', 'KYU_AI_N8N_EMBEDDING_URL',
    'KYU_AI_N8N_WEBHOOK_SECRET', 'NVIDIA_EMBEDDING_MODEL', 'NVIDIA_EMBEDDING_DIMENSIONS'].map(key => [key, process.env[key]]));
  const priorFetch = globalThis.fetch;
  delete process.env.NVIDIA_EMBEDDING_MODEL;
  delete process.env.NVIDIA_EMBEDDING_DIMENSIONS;
  Object.assign(process.env, {
    NVIDIA_EMBEDDING_ENABLED: 'true', NVIDIA_API_KEY: '',
    KYU_AI_N8N_WEBHOOK_SECRET: 'local-test-header-secret-over-32-characters',
    KYU_AI_N8N_EMBEDDING_URL: 'http://127.0.0.1:5678/webhook/kyu-nvidia-local',
  });
  try {
    let count = 0;
    globalThis.fetch = async (url, init) => {
      count++;
      assert.equal(String(url), process.env.KYU_AI_N8N_EMBEDDING_URL);
      assert.equal(init.headers.Authorization, undefined);
      assert.equal(init.headers['X-Kyu-Assistant-Token'], process.env.KYU_AI_N8N_WEBHOOK_SECRET);
      const body = JSON.parse(init.body);
      assert.equal(body.input_type, 'query');
      assert.equal(body.model, 'nvidia/nemotron-3.5-embed-1b');
      assert.equal(body.dimensions, 2048);
      return Response.json({ model: 'nvidia/nemotron-3.5-embed-1b',
        data: [{ index: 0, embedding: [1, ...Array(2047).fill(0)] }], usage: { prompt_tokens: 8 } });
    };
    const adapter = nvidiaEmbedder();
    assert.equal(adapter.identity, CANONICAL_EMBEDDING_IDENTITY);
    assert.equal(adapter.identity, 'nvidia:nvidia/nemotron-3.5-embed-1b:2048');
    assert.equal((await adapter.embed(['synthetic networking question'], 'query')).vectors[0].length, 2048);
    process.env.KYU_AI_N8N_EMBEDDING_URL = 'http://127.0.0.1:15678/webhook/kyu-nvidia-local';
    assert.ok(nvidiaEmbedder(), 'loopback n8n on a non-default port is accepted');
    for (const url of ['https://example.test/webhook/kyu-nvidia-local', 'http://127.0.0.1:5678/rest/credentials',
      'http://localhost.example.test:15678/webhook/kyu-nvidia-local', 'http://10.0.0.5:15678/webhook/kyu-nvidia-local',
      'http://127.0.0.1:5678/webhook/kyu-nvidia-local?token=unsafe']) {
      process.env.KYU_AI_N8N_EMBEDDING_URL = url;
      assert.equal(nvidiaEmbedder(), null);
    }
    assert.equal(count, 1);
  } finally {
    globalThis.fetch = priorFetch;
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});

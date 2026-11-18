import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseAssetOrigin } from '../../src/lib/asset-origin.ts';

test('optional CDN leaves the application origin alone and accepts only public HTTPS or loopback HTTP origins', () => {
  assert.equal(parseAssetOrigin(undefined), undefined);
  assert.equal(parseAssetOrigin(''), undefined);
  assert.equal(parseAssetOrigin('https://static.example.com/'), 'https://static.example.com');
  assert.equal(parseAssetOrigin('http://127.0.0.1:3446'), 'http://127.0.0.1:3446');
  for (const value of ['http://evil.example','https://user:secret@cdn.example','https://cdn.example/path',
    'https://cdn.example/?token=secret','https://cdn.example/#secret','file:///tmp/',' https://cdn.example']) {
    assert.throws(() => parseAssetOrigin(value));
  }
});

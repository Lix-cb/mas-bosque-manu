import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parseEnv } from 'node:util';

import { isAllowedOrigin } from '../src/lib/cors.ts';

test('`private` lets in pages from this computer and the local network', () => {
  for (const origin of [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://[::1]:5173',
    'http://192.168.1.20:5173',
    'http://192.168.137.1:5173',
    'http://10.0.0.5:8081',
    'http://172.20.10.3:5173',
    'http://laptop-bosque.local:5173',
  ]) {
    assert.equal(isAllowedOrigin(origin, ['private']), true, origin);
  }
});

test('`private` keeps public websites and odd origins out', () => {
  for (const origin of [
    'https://example.com',
    'http://8.8.8.8',
    'http://172.32.0.1:5173',
    'http://192.169.1.1',
    'http://192.168.1.20.example.com',
    'http://localhost.example.com',
    'file://',
    'null',
  ]) {
    assert.equal(isAllowedOrigin(origin, ['private']), false, origin);
  }
});

test('`*` and exact origins keep working', () => {
  assert.equal(isAllowedOrigin('https://example.com', ['*']), true);
  assert.equal(isAllowedOrigin('http://192.168.1.20:5173', ['http://192.168.1.20:5173']), true);
  assert.equal(isAllowedOrigin('http://192.168.1.21:5173', ['http://192.168.1.20:5173']), false);
});

test('.env.example uses the local-network policy', () => {
  const parsed = parseEnv(readFileSync(new URL('../.env.example', import.meta.url), 'utf8'));
  assert.equal(parsed.CORS_ORIGINS, 'private');
});

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parseEnv } from 'node:util';

// The README and the demo script tell the team which passwords the seed creates.
// Node reads `#` as the start of a comment in unquoted .env values, so a default like
// "Admin#2026" silently became "Admin". These tests keep docs and config in sync.
const DOCUMENTED = { admin: 'Admin-2026', rescuer: 'Rescate-2026' };

test('.env.example produces the documented seed passwords', () => {
  const parsed = parseEnv(readFileSync(new URL('../.env.example', import.meta.url), 'utf8'));
  assert.equal(parsed.SEED_ADMIN_PASSWORD, DOCUMENTED.admin);
  assert.equal(parsed.SEED_RESCUER_PASSWORD, DOCUMENTED.rescuer);
});

test('the README lists the same test passwords', () => {
  const readme = readFileSync(new URL('../../../README.md', import.meta.url), 'utf8');
  assert.ok(readme.includes(`\`${DOCUMENTED.admin}\``), 'admin password missing from README');
  assert.ok(readme.includes(`\`${DOCUMENTED.rescuer}\``), 'rescuer password missing from README');
});

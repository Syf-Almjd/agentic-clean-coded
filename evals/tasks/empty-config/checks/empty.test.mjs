import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadConfig } from '../src/config.mjs';

const file = name => fileURLToPath(new URL('./inputs/' + name, import.meta.url));
const defaults = { port: 8080, logLevel: 'info' };

test('an empty file means defaults', () => {
  assert.deepEqual(loadConfig(file('empty.json')), defaults);
});
test('a blank file means defaults', () => {
  assert.deepEqual(loadConfig(file('blank.json')), defaults);
});
test('an empty file gives each caller its own copy', () => {
  loadConfig(file('empty.json')).port = 1;
  assert.deepEqual(loadConfig(file('empty.json')), defaults);
});
test('a mistake in the file is still reported with its path', () => {
  assert.throws(() => loadConfig(file('typo.json')), /typo\.json/);
});
test('valid settings still apply', () => {
  assert.deepEqual(loadConfig(file('level.json')), { port: 8080, logLevel: 'debug' });
});

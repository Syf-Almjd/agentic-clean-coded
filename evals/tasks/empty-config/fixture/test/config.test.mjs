import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadConfig } from '../src/config.mjs';

const file = name => fileURLToPath(new URL('./files/' + name, import.meta.url));

test('a missing file means defaults', () => {
  assert.deepEqual(loadConfig(file('missing.json')), { port: 8080, logLevel: 'info' });
});
test('the file overrides the defaults', () => {
  assert.deepEqual(loadConfig(file('port.json')), { port: 9000, logLevel: 'info' });
});
test('a broken file stops the start', () => {
  assert.throws(() => loadConfig(file('broken.json')), /Invalid config .*broken\.json/);
});
test('callers cannot change the defaults', () => {
  loadConfig(file('missing.json')).port = 1;
  assert.equal(loadConfig(file('missing.json')).port, 8080);
});

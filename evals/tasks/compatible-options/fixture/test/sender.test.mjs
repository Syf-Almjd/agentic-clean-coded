import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSender } from '../src/sender.mjs';

test('send passes the message and the default timeout', async () => {
  const calls = [];
  await createSender(async (...args) => { calls.push(args); })('hello');
  assert.deepEqual(calls, [['hello', { timeout: 1000 }]]);
});
test('send returns the transport result', async () => {
  assert.equal(await createSender(async () => 'id-1')('hello'), 'id-1');
});
test('send rejects when delivery fails', async () => {
  await assert.rejects(createSender(async () => { throw new Error('offline'); })('hello'), /offline/);
});

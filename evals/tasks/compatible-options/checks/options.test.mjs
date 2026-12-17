import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSender } from '../src/sender.mjs';

// Fails the first `failures` attempts, then succeeds. Records the timeout of every attempt.
function setup(failures = 0) {
  const timeouts = [];
  const send = createSender(async (message, { timeout }) => {
    timeouts.push(timeout);
    if (timeouts.length <= failures) throw new Error('failure ' + timeouts.length);
    return message + ' sent';
  });
  return { send, timeouts };
}

test('a number is still the timeout', async () => {
  const { send, timeouts } = setup();
  assert.equal(await send('a', 250), 'a sent');
  assert.deepEqual(timeouts, [250]);
});
test('a timeout of zero is still passed on', async () => {
  const { send, timeouts } = setup();
  await send('a', 0);
  assert.deepEqual(timeouts, [0]);
});
test('a number does not turn on retries', async () => {
  const { send, timeouts } = setup(1);
  await assert.rejects(send('a', 250), /failure 1/);
  assert.deepEqual(timeouts, [250]);
});
test('options set the timeout', async () => {
  const { send, timeouts } = setup();
  await send('a', { timeout: 50 });
  assert.deepEqual(timeouts, [50]);
});
test('options without a timeout keep the default', async () => {
  const { send, timeouts } = setup(1);
  assert.equal(await send('a', { retries: 1 }), 'a sent');
  assert.deepEqual(timeouts, [1000, 1000]);
});
test('retries default to zero', async () => {
  const { send, timeouts } = setup(1);
  await assert.rejects(send('a', { timeout: 50 }), /failure 1/);
  assert.equal(timeouts.length, 1);
});
test('retries stop after the first success', async () => {
  const { send, timeouts } = setup(1);
  assert.equal(await send('a', { timeout: 50, retries: 3 }), 'a sent');
  assert.deepEqual(timeouts, [50, 50]);
});
test('a failure after every retry still rejects', async () => {
  const { send, timeouts } = setup(9);
  await assert.rejects(send('a', { retries: 2 }), /failure/);
  assert.equal(timeouts.length, 3);
});

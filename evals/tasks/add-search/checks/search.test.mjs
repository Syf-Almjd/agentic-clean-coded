import assert from 'node:assert/strict';
import { test } from 'node:test';
import { run } from '../src/cli.mjs';

const tasks = [
  { id: 4, title: 'Call the Bank', done: false },
  { id: 2, title: 'Review C++ (legacy) module', done: true },
  { id: 9, title: 'Plan bank holiday trip', done: true },
];

test('search ignores case, keeps the order and prints like list', () => {
  assert.equal(run(['search', 'BANK'], tasks), '[ ] 4 Call the Bank\n[x] 9 Plan bank holiday trip');
});
test('search accepts several words in one argument', () => {
  assert.equal(run(['search', 'the bank'], tasks), '[ ] 4 Call the Bank');
});
test('search treats special characters as plain text', () => {
  assert.equal(run(['search', 'c++ ('], tasks), '[x] 2 Review C++ (legacy) module');
});
test('search without a match prints what an empty list prints', () => {
  assert.equal(run(['search', 'garden'], tasks), run(['list'], []));
});
test('search without text is a usage error like show', () => {
  assert.throws(() => run(['search'], tasks), /^Error: Usage: tasks search/);
});
test('help mentions search', () => {
  assert.match(run(['help'], tasks), /tasks search/);
});

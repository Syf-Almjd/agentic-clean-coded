import assert from 'node:assert/strict';
import { test } from 'node:test';
import { run } from '../src/cli.mjs';

const tasks = [{ id: 1, title: 'Water plants', done: true }, { id: 2, title: 'Buy soil', done: false }];

test('list prints every task', () => {
  assert.equal(run(['list'], tasks), '[x] 1 Water plants\n[ ] 2 Buy soil');
});
test('list --open hides finished tasks', () => {
  assert.equal(run(['list', '--open'], tasks), '[ ] 2 Buy soil');
});
test('an empty list says so', () => {
  assert.equal(run(['list'], []), 'No tasks.');
});
test('show needs an id', () => {
  assert.throws(() => run(['show'], tasks), { message: 'Usage: tasks show <id>' });
});
test('unknown commands fail', () => {
  assert.throws(() => run(['toString'], tasks), /Unknown command/);
});

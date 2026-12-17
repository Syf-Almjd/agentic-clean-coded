import assert from 'node:assert/strict';
import { test } from 'node:test';
import { receipt } from '../src/receipt.mjs';

const lines = (currency, ...items) => receipt({
  id: 'B2', currency, items: items.map(([name, quantity, unitPrice]) => ({ name, quantity, unitPrice })),
}).trimEnd().split('\n');

test('the total follows the unchanged lines', () => {
  assert.deepEqual(lines('USD', ['Mug', 2, 500], ['Pen', 1, 250]), ['Receipt B2', '2 x Mug', '1 x Pen', 'Total: $12.50']);
});
test('large totals group thousands', () => {
  assert.equal(lines('USD', ['Desk', 3, 45000]).at(-1), 'Total: $1,350.00');
});
test('yen has no decimals', () => {
  assert.equal(lines('JPY', ['Tea', 3, 500]).at(-1), 'Total: ¥1,500');
});
test('dinar has three decimals', () => {
  assert.equal(lines('KWD', ['Oud', 1, 12500]).at(-1), 'Total: KD 12.500');
});
test('a return shows a negative total', () => {
  assert.equal(lines('EUR', ['Mug', -1, 500]).at(-1), 'Total: -€5.00');
});
test('an empty order totals zero', () => {
  assert.equal(lines('USD').at(-1), 'Total: $0.00');
});

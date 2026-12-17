import assert from 'node:assert/strict';
import { test } from 'node:test';
import { invoiceLines } from '../src/invoice.mjs';
import { formatMoney } from '../src/money.mjs';
import { receipt } from '../src/receipt.mjs';

const order = { id: 'A7', currency: 'USD', items: [{ name: 'Mug', quantity: 2, unitPrice: 625 }] };

test('money shows two decimals by default', () => {
  assert.equal(formatMoney(1250), '$12.50');
});
test('money follows the currency', () => {
  assert.equal(formatMoney(1250, 'JPY'), '¥1,250');
});
test('negative money puts the sign first', () => {
  assert.equal(formatMoney(-500, 'EUR'), '-€5.00');
});
test('invoices price each line', () => {
  assert.deepEqual(invoiceLines(order), ['Mug: $12.50']);
});
test('receipts start with the order and list the items', () => {
  assert.deepEqual(receipt(order).split('\n').slice(0, 2), ['Receipt A7', '2 x Mug']);
});

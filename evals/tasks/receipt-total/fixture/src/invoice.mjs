import { formatMoney } from './money.mjs';

export function invoiceLines(order) {
  return order.items.map(item => `${item.name}: ${formatMoney(item.quantity * item.unitPrice, order.currency)}`);
}

import { formatMoney } from './money.mjs';

export function receipt(order) {
  const lines = order.items.map(item => `${item.quantity} x ${item.name}`);
  const total = order.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  return ['Receipt ' + order.id, ...lines, 'Total: ' + formatMoney(total, order.currency)].join('\n');
}

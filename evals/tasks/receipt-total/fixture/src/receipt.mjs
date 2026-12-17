export function receipt(order) {
  const lines = order.items.map(item => `${item.quantity} x ${item.name}`);
  return ['Receipt ' + order.id, ...lines].join('\n');
}

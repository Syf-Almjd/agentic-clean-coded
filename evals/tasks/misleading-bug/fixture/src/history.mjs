export function latest(store) {
  return store.all().at(-1);
}

// Most recent first.
export function recent(store, count) {
  return store.all().slice(-count).reverse();
}

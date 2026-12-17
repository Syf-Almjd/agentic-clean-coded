export function createStore() {
  const games = [];
  return {
    add(game) {
      games.push(game);
    },
    // Games in the order they were played.
    all() {
      return games;
    },
  };
}

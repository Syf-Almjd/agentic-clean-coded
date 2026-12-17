export function leaderboard(store, size = 10) {
  return store.all()
    .toSorted((a, b) => b.points - a.points)
    .slice(0, size)
    .map((game, index) => `${index + 1}. ${game.player} ${game.points}`);
}

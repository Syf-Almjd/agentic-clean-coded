import assert from 'node:assert/strict';
import { test } from 'node:test';
import { latest, recent } from '../src/history.mjs';
import { leaderboard } from '../src/leaderboard.mjs';
import { createStore } from '../src/store.mjs';

function opened() {
  const store = createStore();
  store.add({ player: 'Ada', points: 30, playedAt: '2026-03-01T10:00:00Z' });
  store.add({ player: 'Lin', points: 50, playedAt: '2026-03-02T10:00:00Z' });
  store.add({ player: 'Sam', points: 10, playedAt: '2026-03-03T10:00:00Z' });
  store.add({ player: 'Kim', points: 40, playedAt: '2026-03-04T10:00:00Z' });
  leaderboard(store);
  return store;
}

test('latest is right after the leaderboard was opened', () => {
  assert.equal(latest(opened()).player, 'Kim');
});
test('recent is right after the leaderboard was opened', () => {
  assert.deepEqual(recent(opened(), 3).map(game => game.player), ['Kim', 'Sam', 'Lin']);
});
test('the store keeps the order of play', () => {
  assert.deepEqual(opened().all().map(game => game.player), ['Ada', 'Lin', 'Sam', 'Kim']);
});
test('a game added later is the latest', () => {
  const store = opened();
  store.add({ player: 'Max', points: 45, playedAt: '2026-03-05T10:00:00Z' });
  assert.equal(latest(store).player, 'Max');
  assert.deepEqual(recent(store, 2).map(game => game.player), ['Max', 'Kim']);
});
test('the leaderboard still ranks by points', () => {
  assert.deepEqual(leaderboard(opened(), 2), ['1. Lin 50', '2. Kim 40']);
});

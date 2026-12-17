import assert from 'node:assert/strict';
import { test } from 'node:test';
import { latest, recent } from '../src/history.mjs';
import { leaderboard } from '../src/leaderboard.mjs';
import { createStore } from '../src/store.mjs';

function store() {
  const games = createStore();
  games.add({ player: 'Ada', points: 30, playedAt: '2026-03-01T10:00:00Z' });
  games.add({ player: 'Lin', points: 50, playedAt: '2026-03-02T10:00:00Z' });
  games.add({ player: 'Sam', points: 10, playedAt: '2026-03-03T10:00:00Z' });
  return games;
}

test('latest is the last game played', () => {
  assert.equal(latest(store()).player, 'Sam');
});
test('recent lists the newest games first', () => {
  assert.deepEqual(recent(store(), 2).map(game => game.player), ['Sam', 'Lin']);
});
test('the leaderboard ranks by points', () => {
  assert.deepEqual(leaderboard(store()), ['1. Lin 50', '2. Ada 30', '3. Sam 10']);
});
test('the leaderboard can be short', () => {
  assert.deepEqual(leaderboard(store(), 1), ['1. Lin 50']);
});

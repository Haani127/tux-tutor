import test from 'node:test';
import assert from 'node:assert/strict';
import { shareCardStats } from './shareCard.js';

test('formats share card stats for download and social sharing', () => {
  assert.deepEqual(shareCardStats({ level: 4, xp: 1234, streak: 7, rank: 2 }).map((item) => item.value), ['4', '1,234 XP', '7 days', '#2']);
  assert.deepEqual(shareCardStats({}).map((item) => item.value), ['1', '0 XP', '0 days', 'Learner']);
});

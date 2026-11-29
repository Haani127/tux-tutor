const test = require('node:test');
const assert = require('node:assert/strict');
const { summarizeMissionEvents } = require('./analyticsMetrics');

test('summarizes completion, drop-off, hints, failures, average time, and active users', () => {
  const now = new Date('2026-11-27T12:00:00.000Z');
  const mission = { id: 4, title: 'Text filters', worldRef: { name: 'Text Processing' } };
  const events = [
    { userId: 1, missionId: 4, event: 'started', createdAt: '2026-11-26T10:00:00Z', mission },
    { userId: 2, missionId: 4, event: 'started', createdAt: '2026-11-26T10:00:00Z', mission },
    { userId: 1, missionId: 4, event: 'hint_used', createdAt: '2026-11-26T10:01:00Z', mission },
    { userId: 1, missionId: 4, event: 'failed_validation', metadata: { reason: 'invalid_nonce' }, createdAt: '2026-11-26T10:02:00Z', mission },
    { userId: 1, missionId: 4, event: 'completed', metadata: { elapsedSeconds: 120 }, createdAt: '2026-11-26T10:03:00Z', mission },
  ];
  const result = summarizeMissionEvents(events, { days: 30, now });
  assert.deepEqual(result.missions[0], {
    missionId: 4, title: 'Text filters', world: 'Text Processing', starts: 2,
    completions: 1, hints: 1, failures: 1, abandoned: 0,
    completionSeconds: [120], completionRate: 50, dropOff: 1, averageSeconds: 120,
  });
  assert.deepEqual(result.commonFailures, [{ reason: 'invalid_nonce', count: 1 }]);
  assert.deepEqual(result.dailyActiveUsers, [{ date: '2026-11-26', users: 2 }]);
});

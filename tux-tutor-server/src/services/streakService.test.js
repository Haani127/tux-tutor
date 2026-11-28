const test = require('node:test');
const assert = require('node:assert/strict');
const {
  STREAK_FREEZE_WEEK_MS,
  MAX_STREAK_FREEZES,
  isStreakFreezeGrantDue,
  resolveStreakAfterCompletion,
} = require('./streakService');

function daysAgoDate(days) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d;
}

test('initial daily completion starts a streak without spending a freeze', () => {
  const res = resolveStreakAfterCompletion({
    streakCurrent: 0,
    streakBest: 0,
    lastDailyCompletedDate: null,
    streakFreezes: 1,
    isDailyMission: true,
    notCompletedToday: true,
  });

  assert.equal(res.newStreakCurrent, 1);
  assert.equal(res.streakFreezeUsed, false);
  assert.equal(res.streakFreezesAfter, 1);
});

test('consecutive daily completions increment without spending a freeze', () => {
  const res = resolveStreakAfterCompletion({
    streakCurrent: 4,
    streakBest: 4,
    lastDailyCompletedDate: daysAgoDate(1),
    streakFreezes: 1,
    isDailyMission: true,
    notCompletedToday: true,
  });

  assert.equal(res.newStreakCurrent, 5);
  assert.equal(res.streakFreezeUsed, false);
  assert.equal(res.streakFreezesAfter, 1);
});

test('missed day with a banked freeze spends the freeze and keeps the streak', () => {
  const res = resolveStreakAfterCompletion({
    streakCurrent: 5,
    streakBest: 5,
    lastDailyCompletedDate: daysAgoDate(3), // missed yesterday and the day before
    streakFreezes: 1,
    isDailyMission: true,
    notCompletedToday: true,
  });

  assert.equal(res.streakFreezeUsed, true);
  assert.equal(res.newStreakCurrent, 6);
  assert.equal(res.streakFreezesAfter, 0);
});

test('missed day without a banked freeze resets the streak', () => {
  const res = resolveStreakAfterCompletion({
    streakCurrent: 5,
    streakBest: 5,
    lastDailyCompletedDate: daysAgoDate(2),
    streakFreezes: 0,
    isDailyMission: true,
    notCompletedToday: true,
  });

  assert.equal(res.streakFreezeUsed, false);
  assert.equal(res.newStreakCurrent, 1);
  assert.equal(res.streakFreezesAfter, 0);
});

test('non-daily completions never touch the streak or spend a freeze', () => {
  const res = resolveStreakAfterCompletion({
    streakCurrent: 7,
    streakBest: 9,
    lastDailyCompletedDate: daysAgoDate(1),
    streakFreezes: 2,
    isDailyMission: false,
    notCompletedToday: true,
  });

  assert.equal(res.newStreakCurrent, 7);
  assert.equal(res.streakFreezeUsed, false);
  assert.equal(res.streakFreezesAfter, 2);
});

test('daily completions already done today do not re-spend a freeze', () => {
  const res = resolveStreakAfterCompletion({
    streakCurrent: 3,
    streakBest: 3,
    lastDailyCompletedDate: daysAgoDate(0),
    streakFreezes: 1,
    isDailyMission: true,
    notCompletedToday: false,
  });

  assert.equal(res.streakFreezeUsed, false);
  assert.equal(res.newStreakCurrent, 3);
});

test('freeze grant is due once per week at most', () => {
  const now = new Date();
  // Never granted (null) → anchored to account creation; not due yet.
  assert.equal(isStreakFreezeGrantDue(null, daysAgoDate(1), now), false);
  // Granted 8 days ago → due again.
  assert.equal(isStreakFreezeGrantDue(daysAgoDate(8), now, now), true);
  // Granted 2 days ago → not due yet.
  assert.equal(isStreakFreezeGrantDue(daysAgoDate(2), now, now), false);
  assert.equal(MAX_STREAK_FREEZES, 2);
  assert.equal(STREAK_FREEZE_WEEK_MS, 7 * 24 * 60 * 60 * 1000);
});

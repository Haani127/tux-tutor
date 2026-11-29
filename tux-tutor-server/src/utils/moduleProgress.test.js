const test = require('node:test');
const assert = require('node:assert/strict');
const { getModuleProgress } = require('./moduleProgress');

function mission(status) {
  return { status };
}

test('all regular missions complete with a pending boss is not 100%', () => {
  const progress = getModuleProgress({
    missions: [mission('completed'), mission('completed'), mission('completed'), mission('completed'), mission('completed')],
    boss: { status: 'current' },
  });

  assert.equal(progress.completed, 5);
  assert.equal(progress.total, 6);
  assert.equal(progress.percent, 83);
  assert.equal(progress.isComplete, false);
});

test('some regular missions pending reports partial progress', () => {
  const progress = getModuleProgress({
    missions: [mission('completed'), mission('completed'), mission('current'), mission('locked')],
    boss: { status: 'locked' },
  });

  assert.equal(progress.percent, 40);
  assert.equal(progress.isComplete, false);
});

test('all missions and the boss complete is 100%', () => {
  const progress = getModuleProgress({
    missions: [mission('completed'), mission('completed'), mission('completed')],
    boss: { status: 'completed' },
  });

  assert.equal(progress.percent, 100);
  assert.equal(progress.isComplete, true);
});

test('module activity counts are dynamic', () => {
  assert.equal(
    getModuleProgress({ missions: [mission('completed')], boss: { status: 'locked' } }).percent,
    50
  );
  assert.equal(
    getModuleProgress({ missions: [mission('completed')], boss: null }).percent,
    100
  );
  assert.equal(
    getModuleProgress({ missions: [mission('completed'), mission('completed'), mission('current')], boss: null }).percent,
    67
  );
});

test('profile summary counts are supported', () => {
  const progress = getModuleProgress({
    completedMissions: 5,
    totalMissions: 5,
    completedBosses: 0,
    totalBosses: 1,
  });

  assert.equal(progress.percent, 83);
  assert.equal(progress.isComplete, false);
});

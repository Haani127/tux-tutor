import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCompletionToDashboard,
  applyCompletionToUser,
  applyOptimisticToDashboard,
  applyOptimisticToUser,
  calculateLevelFromXp,
  calculateXpToNext,
  estimateMissionXpReward,
  getModuleProgress,
  markMissionCompletedInWorlds,
} from './progressState.js';

function createDashboardFixture() {
  return {
    user: {
      name: 'Test User',
      level: 1,
      xp: 0,
      xpToNext: 500,
    },
    streak: { current: 0, best: 0, activeToday: false },
    stats: { missionsCompleted: 0, missionsTotal: 6, totalXp: 0 },
    worlds: [
      {
        id: 1,
        name: 'Terminal Shell',
        orderIndex: 1,
        unlocked: true,
        progress: 0,
        missions: [
          { id: 1, title: 'Mission 1', status: 'current', xpReward: 50 },
          { id: 2, title: 'Mission 2', status: 'locked', xpReward: 50 },
        ],
        boss: { id: 3, status: 'locked' },
      },
    ],
  };
}

test('calculateLevelFromXp and calculateXpToNext match backend progression tiers', () => {
  assert.equal(calculateLevelFromXp(0), 1);
  assert.equal(calculateLevelFromXp(499), 1);
  assert.equal(calculateLevelFromXp(500), 2);
  // calculateXpToNext takes TOTAL xp and returns remaining XP within the
  // current 500-XP level span (same model as the backend dashboard).
  assert.equal(calculateXpToNext(0), 500);
  assert.equal(calculateXpToNext(499), 1);
  assert.equal(calculateXpToNext(500), 500);
  assert.equal(calculateXpToNext(600), 400);
});

test('estimateMissionXpReward applies progressive hint penalty with 10 XP floor', () => {
  assert.equal(estimateMissionXpReward(50, 0), 50);
  assert.equal(estimateMissionXpReward(50, 1), 40);
  assert.equal(estimateMissionXpReward(50, 2), 30);
  assert.equal(estimateMissionXpReward(50, 3), 20);
  assert.equal(estimateMissionXpReward(15, 5), 10);
});

test('optimistic update followed by completion reconciliation updates XP and stats without double-counting', () => {
  const initialUser = { id: 1, level: 1, xp: 0, streak: 0 };
  const initialDashboard = createDashboardFixture();

  // 1. Optimistic update
  const optUser = applyOptimisticToUser(initialUser, 50);
  const optDashboard = applyOptimisticToDashboard(initialDashboard, {
    missionId: 1,
    earnedXp: 50,
    alreadyCompleted: false,
  });

  assert.equal(optUser.xp, 50);
  assert.equal(optDashboard.user.xp, 50);
  assert.equal(optDashboard.stats.totalXp, 50);
  assert.equal(optDashboard.stats.missionsCompleted, 1);
  assert.equal(optDashboard.worlds[0].missions[0].status, 'completed');
  assert.equal(optDashboard.worlds[0].missions[1].status, 'current');
  assert.equal(optDashboard.worlds[0].progress, 33);

  // 2. Authoritative completion payload arrives (also 50 totalXp)
  const serverResult = {
    alreadyCompleted: false,
    xpAwarded: 50,
    totalXp: 50,
    newLevel: 1,
    streak: 1,
  };
  const finalUser = applyCompletionToUser(optUser, serverResult);
  const finalDashboard = applyCompletionToDashboard(optDashboard, serverResult, {
    missionId: 1,
  });

  assert.equal(finalUser.xp, 50);
  assert.equal(finalUser.streak, 1);
  assert.equal(finalDashboard.user.xp, 50);
  assert.equal(finalDashboard.stats.totalXp, 50);
  assert.equal(finalDashboard.stats.missionsCompleted, 1);
  assert.equal(finalDashboard.streak.current, 1);
  assert.equal(finalDashboard.streak.activeToday, true);
});

test('markMissionCompletedInWorlds unlocks boss when all regular missions complete', () => {
  const worlds = markMissionCompletedInWorlds(
    [
      {
        id: 1,
        unlocked: true,
        progress: 50,
        missions: [
          { id: 1, status: 'completed' },
          { id: 2, status: 'current' },
        ],
        boss: { id: 3, status: 'locked' },
      },
    ],
    2
  );

  assert.equal(worlds[0].progress, 67);
  assert.equal(worlds[0].missions[1].status, 'completed');
  assert.equal(worlds[0].boss.status, 'current');
});

test('getModuleProgress counts the boss assessment as a required activity', () => {
  const world = {
    missions: [
      { id: 1, status: 'completed' },
      { id: 2, status: 'completed' },
      { id: 3, status: 'completed' },
      { id: 4, status: 'completed' },
      { id: 5, status: 'completed' },
    ],
    boss: { id: 6, status: 'current' },
  };

  const progress = getModuleProgress(world);
  assert.equal(progress.completed, 5);
  assert.equal(progress.total, 6);
  assert.equal(progress.percent, 83);
  assert.equal(progress.isComplete, false);
  assert.equal(progress.completedMissions, 5);
  assert.equal(progress.totalMissions, 5);
  assert.equal(progress.completedBosses, 0);
  assert.equal(progress.totalBosses, 1);
});

test('getModuleProgress reports partial progress while regular missions are pending', () => {
  const world = {
    missions: [
      { id: 1, status: 'completed' },
      { id: 2, status: 'completed' },
      { id: 3, status: 'completed' },
      { id: 4, status: 'current' },
      { id: 5, status: 'locked' },
    ],
    boss: { id: 6, status: 'locked' },
  };

  const progress = getModuleProgress(world);
  assert.equal(progress.completed, 3);
  assert.equal(progress.total, 6);
  assert.equal(progress.percent, 50);
  assert.equal(progress.isComplete, false);
});

test('getModuleProgress reaches 100 only when missions and boss are complete', () => {
  const world = {
    missions: [
      { id: 1, status: 'completed' },
      { id: 2, status: 'completed' },
    ],
    boss: { id: 3, status: 'completed' },
  };

  const progress = getModuleProgress(world);
  assert.equal(progress.percent, 100);
  assert.equal(progress.isComplete, true);
});

test('getModuleProgress adapts to modules with different activity counts', () => {
  const singleMissionModule = getModuleProgress({
    missions: [{ id: 1, status: 'completed' }],
    boss: { id: 2, status: 'locked' },
  });
  assert.equal(singleMissionModule.percent, 50);

  const threeMissionModule = getModuleProgress({
    missions: [
      { id: 1, status: 'completed' },
      { id: 2, status: 'completed' },
      { id: 3, status: 'current' },
    ],
    boss: null,
  });
  assert.equal(threeMissionModule.percent, 67);
  assert.equal(threeMissionModule.totalBosses, 0);

  const bossOnlyModule = getModuleProgress({
    missions: [],
    boss: { id: 1, status: 'current' },
  });
  assert.equal(bossOnlyModule.percent, 0);
  assert.equal(bossOnlyModule.total, 1);
});

test('getModuleProgress accepts profile summary counts', () => {
  const progress = getModuleProgress({
    completedMissions: 5,
    totalMissions: 5,
    completedBosses: 0,
    totalBosses: 1,
  });

  assert.equal(progress.completed, 5);
  assert.equal(progress.total, 6);
  assert.equal(progress.percent, 83);
  assert.equal(progress.isComplete, false);
});

test('completing the boss assessment takes the module to 100', () => {
  const worlds = markMissionCompletedInWorlds(
    [
      {
        id: 1,
        unlocked: true,
        progress: 83,
        missions: [
          { id: 1, status: 'completed' },
          { id: 2, status: 'completed' },
          { id: 3, status: 'completed' },
          { id: 4, status: 'completed' },
          { id: 5, status: 'completed' },
        ],
        boss: { id: 6, status: 'current' },
      },
    ],
    6
  );

  assert.equal(worlds[0].boss.status, 'completed');
  assert.equal(worlds[0].progress, 100);
});


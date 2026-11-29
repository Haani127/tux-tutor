const prisma = require('../../db');
const { formatDisplayName } = require('../../src/utils/displayName');
const { getModuleProgress } = require('../../src/utils/moduleProgress');
const { isStreakFreezeGrantDue, MAX_STREAK_FREEZES } = require('../../src/services/streakService');

/**
 * dashboardService — all SQL queries for GET /api/dashboard.
 * Uses Prisma ORM; no raw SQL except for the XP aggregation.
 */

/**
 * Generates deterministic YYYYMMDD string for date-based daily mission selection.
 */
function getTodayDateString(d = new Date()) {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}${mm}${dd}`;
}

/**
 * Mulberry32 seeded PRNG for deterministic daily picks.
 * Returns a number between 0 (inclusive) and 1 (exclusive).
 */
function seededRandom(seed) {
  let t = (seed += 0x6D2B79F5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/**
 * Difficulty label based on xpReward:
 * <50 = Easy, 50-80 = Medium, >80 = Hard
 */
function getDifficulty(xpReward) {
  const xp = Number(xpReward) || 0;
  if (xp < 50) return 'Easy';
  if (xp <= 80) return 'Medium';
  return 'Hard';
}

/**
 * Calculates mission status for a user within a world.
 * - completed: present in UserMission
 * - current:   the first incomplete mission in the world
 * - locked:    all missions after the first incomplete one
 */
function computeMissionStatuses(missions, completedIds) {
  const completedSet = new Set(completedIds);
  let foundCurrent = false;

  return missions.map((m) => {
    if (completedSet.has(m.id)) {
      return { ...m, status: 'completed' };
    }
    if (!foundCurrent) {
      foundCurrent = true;
      return { ...m, status: 'current' };
    }
    return { ...m, status: 'locked' };
  });
}

/**
 * Determines world unlock status.
 * A world is unlocked if the user has completed >= its unlock_requirement
 * missions from the previous world.
 */
function isWorldUnlocked(world, allCompletedIds, worlds) {
  if (world.orderIndex === 1) return true; // first world always unlocked

  const prevWorld = worlds.find((w) => w.orderIndex === world.orderIndex - 1);
  if (!prevWorld) return false;

  const prevCompleted = prevWorld.missions.filter((m) =>
    allCompletedIds.has(m.id)
  ).length;

  return prevCompleted >= world.unlockRequirement;
}

/**
 * Computes deterministic daily mission ID from all missions using date seed.
 * Formula:
 *   seed = YYYY * 10000 + (MM) * 100 + DD
 *   idx = seed % allMissions.length
 *   return allMissions[idx].id
 */
function getDailyMissionId(allMissions, customDate = new Date()) {
  if (!allMissions || allMissions.length === 0) return null;
  const today = customDate || new Date();
  const seed =
    today.getFullYear() * 10000 +
    (today.getMonth() + 1) * 100 +
    today.getDate();
  const idx = seed % allMissions.length;
  return allMissions[idx].id;
}

/**
 * Selects deterministic Command of the Day for a user.
 * - Seeds with today's date (YYYYMMDD as integer) against the FULL mission list
 * - Does NOT re-pick after completion — stays locked for the whole day (LeetCode POTD style)
 * - Separately checks if completed: true/false for the current user
 */
async function getDailyMission(userId, customDate = new Date(), preloadedCompletedIds = null) {
  let allMissions = await prisma.mission.findMany({
    where: { type: 'mission' },
    include: {
      worldRef: {
        select: { id: true, name: true, orderIndex: true },
      },
    },
    orderBy: { id: 'asc' },
  });

  if (!allMissions || allMissions.length === 0) {
    allMissions = await prisma.mission.findMany({
      include: {
        worldRef: {
          select: { id: true, name: true, orderIndex: true },
        },
      },
      orderBy: { id: 'asc' },
    });
  }

  if (!allMissions || allMissions.length === 0) {
    return null;
  }

  const today = customDate || new Date();
  const seed =
    today.getFullYear() * 10000 +
    (today.getMonth() + 1) * 100 +
    today.getDate();
  const idx = seed % allMissions.length;
  const picked = allMissions[idx];

  // Separately check: is this mission already completed by the user?
  let completed = false;
  if (preloadedCompletedIds instanceof Set) {
    completed = preloadedCompletedIds.has(picked.id);
  } else if (userId) {
    const userMission = await prisma.userMission.findFirst({
      where: {
        userId,
        missionId: picked.id,
        status: 'completed',
      },
      select: { id: true },
    });
    completed = Boolean(userMission);
  }

  const worldName = picked.worldRef?.name || picked.world || 'Files & Directories';
  const worldOrderIndex = picked.worldRef?.orderIndex ?? 1;

  return {
    id: picked.id,
    title: picked.title,
    description: picked.description,
    worldName,
    worldId: picked.worldId,
    moduleTag: `MODULE ${String(worldOrderIndex).padStart(2, '0')}`,
    xpReward: picked.xpReward,
    difficulty: getDifficulty(picked.xpReward),
    completed,
    dateString: getTodayDateString(today),
  };
}

/**
 * Main dashboard data aggregation.
 * @param {number} userId
 */
async function getDashboardData(userId) {
  // Fetch user
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      username: true,
      email: true,
      displayName: true,
      level: true,
      xp: true,
      streakCurrent: true,
      streakBest: true,
      lastActiveDate: true,
      lastDailyCompletedDate: true,
      streakFreezes: true,
      lastFreezeGrantedAt: true,
      createdAt: true,
      sudoCount: true,
      failureCount: true,
      nightOwl: true,
    },
  });

  if (!user) throw new Error('User not found');

  // Streak freeze grant: one freeze per week, banked up to MAX_STREAK_FREEZES.
  // Runs on dashboard load; safe to repeat (idempotent by timestamp).
  let streakFreezes = Number(user.streakFreezes ?? 1) || 0;
  let lastFreezeGrantedAt = user.lastFreezeGrantedAt;
  if (streakFreezes < MAX_STREAK_FREEZES && isStreakFreezeGrantDue(lastFreezeGrantedAt, user.createdAt, new Date())) {
    streakFreezes += 1;
    lastFreezeGrantedAt = new Date();
    await prisma.user.update({
      where: { id: userId },
      data: { streakFreezes, lastFreezeGrantedAt },
    });
  }

  // Fetch all worlds with their missions (ordered)
  const worlds = await prisma.world.findMany({
    orderBy: { orderIndex: 'asc' },
    include: {
      missions: {
        orderBy: { orderIndex: 'asc' },
      },
    },
  });

  // Fetch user's completed missions
  const userMissions = await prisma.userMission.findMany({
    where: { userId },
    orderBy: { completedAt: 'asc' },
    select: {
      missionId: true,
      status: true,
      startedAt: true,
      completedAt: true,
      hintsUsed: true,
      askTuxUsed: true,
      score: true,
      mission: { select: { type: true } },
    },
  });
  const completedMissions = userMissions.filter((um) => um.status === 'completed');
  const completedIds = new Set(completedMissions.map((um) => um.missionId));
  const missionStats = completedMissions.map((um) => ({
    missionId: um.missionId,
    completed: true,
    hintUsed: (um.hintsUsed || 0) + (um.askTuxUsed || 0) > 0,
    timeTaken: um.startedAt
      ? Math.max(0, Math.round((new Date(um.completedAt).getTime() - new Date(um.startedAt).getTime()) / 1000))
      : 0,
    score: um.score ?? 100,
  }));

  // Calculate streak active today based on daily command completion
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayStr = getTodayDateString(today);
  const activeToday = Boolean(
    user.lastDailyCompletedDate && user.lastDailyCompletedDate === todayStr
  );

  // Build worlds payload
  const worldsPayload = worlds.map((world) => {
    const unlocked = isWorldUnlocked(world, completedIds, worlds);

    // Split missions and boss
    const regularMissions = world.missions.filter((m) => m.type === 'mission');
    const bossMission = world.missions.find((m) => m.type === 'boss');

    // Assign statuses
    const missionsWithStatus = unlocked
      ? computeMissionStatuses(regularMissions, [...completedIds])
      : regularMissions.map((m) => ({ ...m, status: 'locked' }));

    const completedCount = missionsWithStatus.filter(
      (m) => m.status === 'completed'
    ).length;

    const bossStatus = !unlocked ? 'locked'
      : bossMission && completedIds.has(bossMission.id) ? 'completed'
      : completedCount === regularMissions.length ? 'current'
      : 'locked';

    // Module completion counts every required activity: regular missions and
    // the Boss Assessment. A pending boss keeps the module below 100%.
    const { percent: progress } = getModuleProgress({
      missions: missionsWithStatus,
      boss: bossMission ? { status: bossStatus } : null,
    });

    return {
      id: world.id,
      name: world.name,
      orderIndex: world.orderIndex,
      unlocked,
      progress,
      missions: missionsWithStatus.map((m) => ({
        id: m.id,
        title: m.title,
        description: m.description,
        status: m.status,
        xpReward: m.xpReward,
        command: m.command,
      })),
      boss: bossMission
        ? { id: bossMission.id, status: bossStatus }
        : null,
    };
  });

  // Command of the Day (Daily Mission)
  const dailyMissionPayload = await getDailyMission(userId, today, completedIds);

  // Legacy today's mission (deprecated fallback: first incomplete mission in current world)
  const currentWorld = worldsPayload.find((w) => {
    if (!w.unlocked) return false;
    const allDone =
      w.missions.every((m) => m.status === 'completed') &&
      (w.boss?.status === 'completed' || !w.boss);
    return !allDone;
  });
  const todaysMission = currentWorld
    ? currentWorld.missions.find((m) => m.status === 'current')
    : null;

  const todaysMissionPayload = todaysMission
    ? {
        id: todaysMission.id,
        title: todaysMission.title,
        description: todaysMission.description,
        worldName: currentWorld.name,
        xpReward: todaysMission.xpReward,
      }
    : dailyMissionPayload
    ? {
        id: dailyMissionPayload.id,
        title: dailyMissionPayload.title,
        description: dailyMissionPayload.description,
        worldName: dailyMissionPayload.worldName,
        xpReward: dailyMissionPayload.xpReward,
      }
    : null;

  // Stats
  const totalMissions = worlds.reduce(
    (sum, w) => sum + w.missions.filter((m) => m.type === 'mission').length,
    0
  );

  // Total XP from XpEvents (fallback to user.xp if events haven't been backfilled)
  const xpAgg = await prisma.xpEvent.aggregate({
    where: { userId },
    _sum: { amount: true },
  });
  const totalXp = Math.max(xpAgg._sum.amount ?? 0, user.xp ?? 0);

  // Weekly leaderboard — sum XP events over last 7 days
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  const weeklyXpRaw = await prisma.xpEvent.groupBy({
    by: ['userId'],
    where: { createdAt: { gte: sevenDaysAgo } },
    _sum: { amount: true },
    orderBy: { _sum: { amount: 'desc' } },
    take: 10,
  });

  // Fetch usernames for leaderboard
  const leaderboardUserIds = weeklyXpRaw.map((r) => r.userId);
  const leaderboardUsers = await prisma.user.findMany({
    where: { id: { in: leaderboardUserIds } },
    select: { id: true, username: true, displayName: true },
  });
  const userMap = Object.fromEntries(
    leaderboardUsers.map((u) => [u.id, formatDisplayName(u) || u.username])
  );

  let leaderboard = weeklyXpRaw.map((r, idx) => ({
    rank: idx + 1,
    username: userMap[r.userId] ?? 'unknown',
    weeklyXp: r._sum.amount ?? 0,
    isCurrentUser: r.userId === userId,
  }));

  // If current user isn't in top 10, append them
  if (!leaderboard.some((e) => e.isCurrentUser)) {
    const myWeeklyXp = await prisma.xpEvent.aggregate({
      where: { userId, createdAt: { gte: sevenDaysAgo } },
      _sum: { amount: true },
    });
    leaderboard.push({
      rank: leaderboard.length + 1,
      username: formatDisplayName(user) || user.username,
      weeklyXp: myWeeklyXp._sum.amount ?? 0,
      isCurrentUser: true,
    });
  }

  // Next world to unlock
  const nextLockedWorld = worldsPayload.find((w) => !w.unlocked);
  let nextWorldPayload = null;
  if (nextLockedWorld) {
    const prevWorld = worldsPayload.find(
      (w) => w.orderIndex === nextLockedWorld.orderIndex - 1
    );
    const rawWorld = worlds.find((w) => w.id === nextLockedWorld.id);
    if (prevWorld && rawWorld) {
      const completedInPrev = prevWorld.missions.filter(
        (m) => m.status === 'completed'
      ).length;
      nextWorldPayload = {
        name: nextLockedWorld.name,
        required: rawWorld.unlockRequirement,
        completed: completedInPrev,
      };
    }
  }

  // XP to next level — consistent with the leveling model used everywhere
  // (level = floor(xp / 500) + 1, so a level always spans exactly 500 XP).
  const currentXp = Math.max(0, Number(user.xp) || 0);
  const xpToNext = 500 - (currentXp % 500);

  // All-time leaderboard rank (1 = top learner by total XP).
  const leaderboardRank = await prisma.user.count({
    where: { xp: { gt: user.xp } },
  }) + 1;

  const savedName = user.displayName?.trim() || null;
  const achievements = await prisma.achievement.findMany({
    where: { userId },
    select: { badge: true, earnedAt: true },
    orderBy: { earnedAt: 'asc' },
  });

  return {
    user: {
      name: savedName,
      displayName: savedName,
      username: user.username,
      email: user.email,
      level: user.level,
      xp: user.xp,
      xpToNext,
    },
    streak: {
      current: user.streakCurrent,
      best: user.streakBest,
      activeToday,
      freezes: streakFreezes,
      lastFreezeGrantedAt,
    },
    stats: {
      missionsCompleted: completedIds.size,
      missionsTotal: totalMissions,
      totalXp,
    },
    missionStats,
    sudoCount: user.sudoCount || 0,
    failureCount: user.failureCount || 0,
    nightOwl: Boolean(user.nightOwl),
    achievements,
    worlds: worldsPayload,
    dailyMission: dailyMissionPayload,
    todaysMission: todaysMissionPayload,
    leaderboard,
    nextWorld: nextWorldPayload,
    leaderboardRank,
  };
}

async function saveEarnedAchievements(userId, rawBadges) {
  const badges = [...new Set(rawBadges
    .filter((badge) => typeof badge === 'string')
    .map((badge) => badge.trim())
    .filter((badge) => /^[a-z0-9-]{1,80}$/.test(badge)))];

  if (badges.length) {
    await prisma.achievement.createMany({
      data: badges.map((badge) => ({ userId, badge })),
      skipDuplicates: true,
    });
  }

  return prisma.achievement.findMany({
    where: { userId },
    select: { badge: true, earnedAt: true },
    orderBy: { earnedAt: 'asc' },
  });
}

module.exports = {
  getDashboardData,
  getDailyMission,
  getDailyMissionId,
  getTodayDateString,
  seededRandom,
  isWorldUnlocked,
  computeMissionStatuses,
  saveEarnedAchievements,
};

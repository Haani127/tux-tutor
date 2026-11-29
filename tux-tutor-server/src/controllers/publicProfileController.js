const prisma = require('../../db');
const { getModuleProgress } = require('../utils/moduleProgress');
const { getDailyXpActivity } = require('../services/activityService');

const LEVEL_TIERS = [
  { min: 1, max: 5, title: 'Egg' },
  { min: 6, max: 10, title: 'Chick' },
  { min: 11, max: 20, title: 'Rockhopper' },
  { min: 21, max: 35, title: 'Emperor' },
  { min: 36, max: Infinity, title: 'Root Penguin' },
];

function getPenguinRank(level) {
  return LEVEL_TIERS.find((tier) => level >= tier.min && level <= tier.max)?.title || 'Egg';
}

async function getPublicProfile(req, res) {
  const username = String(req.params.username || '').trim();
  if (!username || username.length > 80) {
    return res.status(404).json({ success: false, error: 'Profile not found.' });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { username },
      select: {
        id: true,
        username: true,
        displayName: true,
        level: true,
        xp: true,
        streakCurrent: true,
        streakBest: true,
        profileIsPublic: true,
      },
    });
    if (!user || !user.profileIsPublic) {
      return res.status(404).json({ success: false, error: 'Profile not found.' });
    }

    const [completedRows, worlds, achievements] = await Promise.all([
      prisma.userMission.findMany({
        where: { userId: user.id, status: 'completed' },
        select: {
          missionId: true,
          mission: { select: { command: true, title: true, type: true } },
        },
      }),
      prisma.world.findMany({
        orderBy: { orderIndex: 'asc' },
        select: {
          id: true,
          name: true,
          orderIndex: true,
          missions: { select: { id: true, type: true } },
        },
      }),
      prisma.achievement.findMany({
        where: { userId: user.id },
        select: { badge: true, earnedAt: true },
        orderBy: { earnedAt: 'asc' },
      }),
    ]);

    const completedMissionIds = new Set(completedRows.map((row) => row.missionId));
    const commands = [];
    const seenCommands = new Set();
    for (const row of completedRows) {
      const rawCommand = row.mission?.command;
      const command = typeof rawCommand === 'string' ? rawCommand.trim() : rawCommand;
      if (!command || seenCommands.has(command)) continue;
      seenCommands.add(command);
      commands.push({ command, missionTitle: row.mission?.title ?? null });
    }
    const leaderboardRank = await prisma.user.count({
      where: { xp: { gt: user.xp } },
    }) + 1;

    const profileWorlds = worlds.map((world) => {
      const regularMissions = world.missions.filter((mission) => mission.type === 'mission');
      const bossMissions = world.missions.filter((mission) => mission.type === 'boss');
      const boss = bossMissions.length
        ? {
            status: completedMissionIds.has(bossMissions[0].id) ? 'completed' : 'pending',
          }
        : null;

      const progress = getModuleProgress({
        missions: regularMissions.map((mission) => ({
          status: completedMissionIds.has(mission.id) ? 'completed' : 'pending',
        })),
        boss,
      });

      return {
        id: world.id,
        name: world.name,
        orderIndex: world.orderIndex,
        completedMissions: progress.completedMissions,
        totalMissions: progress.totalMissions,
        completedBosses: progress.completedBosses,
        totalBosses: progress.totalBosses,
        progress: progress.percent,
        isComplete: progress.isComplete,
      };
    });

    return res.json({
      success: true,
      profile: {
        username: user.username,
        displayName: user.displayName?.trim() || user.username,
        level: user.level,
        penguinRank: getPenguinRank(user.level),
        xp: user.xp,
        streak: user.streakCurrent,
        bestStreak: user.streakBest,
        leaderboardRank,
        badges: achievements.map((achievement) => ({
          id: achievement.badge,
          earnedAt: achievement.earnedAt,
        })),
        commands,
        worlds: profileWorlds,
        missionsCompleted: completedRows.filter((row) => row.mission?.type === 'mission').length,
      },
    });
  } catch (err) {
    console.error('[getPublicProfile Error]:', err);
    return res.status(500).json({ success: false, error: 'Failed to load public profile.' });
  }
}

/**
 * GET /api/users/:username/activity
 * Public: daily XP totals for the trailing 365 days, used by the profile heatmap.
 */
async function getPublicActivity(req, res) {
  const username = String(req.params.username || '').trim();
  if (!username || username.length > 80) {
    return res.status(404).json({ success: false, error: 'Profile not found.' });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { username },
      select: { id: true, username: true, profileIsPublic: true },
    });
    if (!user || !user.profileIsPublic) {
      return res.status(404).json({ success: false, error: 'Profile not found.' });
    }

    const activity = await getDailyXpActivity(user.id);
    return res.json({ success: true, username: user.username, activity });
  } catch (err) {
    console.error('[getPublicActivity Error]:', err);
    return res.status(500).json({ success: false, error: 'Failed to load activity.' });
  }
}

module.exports = { getPublicProfile, getPublicActivity };

const prisma = require('../../db');
const { formatDisplayName } = require('../../src/utils/displayName');

/**
 * leaderboardService — all-time ranking data for GET /api/leaderboard.
 *
 * Ranking is computed in the database (ORDER BY xp DESC), never in the UI.
 * Tie-break: the earlier account wins, then alphabetical username.
 * Ranks are dense 1..N in the returned order.
 */

/**
 * Existing level model used across the app:
 *   level = max(1, floor(xp / 500) + 1)
 * Kept as a fallback for rows with a missing stored level.
 */
function levelFromXp(xp) {
  return Math.max(1, Math.floor((Number(xp) || 0) / 500) + 1);
}

/**
 * @param {number|null} currentUserId
 * @returns {Promise<{total:number, entries:Array, currentUser:object|null, updatedAt:string}>}
 */
async function getLeaderboardData(currentUserId = null) {
  const users = await prisma.user.findMany({
    select: {
      id: true,
      username: true,
      displayName: true,
      email: true,
      xp: true,
      level: true,
      streak: true,
      streakCurrent: true,
      streakBest: true,
      createdAt: true,
    },
    orderBy: [{ xp: 'desc' }, { createdAt: 'asc' }, { username: 'asc' }],
  });

  const entries = users.map((user, index) => {
    const xp = Math.max(0, Number(user.xp) || 0);
    const level = Math.max(1, Number(user.level) || levelFromXp(xp));
    const streak = Math.max(
      0,
      Number(user.streakCurrent ?? user.streak ?? user.streakBest) || 0
    );

    return {
      rank: index + 1,
      id: user.id,
      name: formatDisplayName(user) || user.username,
      username: user.username,
      level,
      xp,
      streak,
      isCurrentUser: currentUserId != null && user.id === currentUserId,
    };
  });

  const currentUser = entries.find((entry) => entry.isCurrentUser) ?? null;

  return {
    total: entries.length,
    entries,
    currentUser,
    updatedAt: new Date().toISOString(),
  };
}

module.exports = {
  getLeaderboardData,
  levelFromXp,
};

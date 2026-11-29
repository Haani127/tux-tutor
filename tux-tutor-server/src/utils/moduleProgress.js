/**
 * moduleProgress.js — single source of truth for module completion on the
 * server.
 *
 * A module's required activities are all of its regular missions plus its
 * Boss Assessment (when one exists). A module only reaches 100% once the boss
 * is also completed, so finishing the regular missions alone cannot mark a
 * module complete.
 *
 * Mirrors `getModuleProgress` in src/utils/progressState.js on the frontend.
 */

function toCount(value) {
  return Math.max(0, Number(value) || 0);
}

/**
 * @param {object} world
 *   Dashboard world: { missions: [{ status }], boss: { status } | null }
 *   Profile summary: { completedMissions, totalMissions,
 *                      completedBosses, totalBosses }
 * @returns {{ completed: number, total: number, percent: number,
 *             completedMissions: number, totalMissions: number,
 *             completedBosses: number, totalBosses: number,
 *             isComplete: boolean }}
 */
function getModuleProgress(world) {
  const missions = Array.isArray(world?.missions) ? world.missions : null;

  const completedMissions = missions
    ? missions.filter((mission) => mission?.status === 'completed').length
    : toCount(world?.completedMissions);
  const totalMissions = missions ? missions.length : toCount(world?.totalMissions);

  let completedBosses = 0;
  let totalBosses = 0;
  if (world?.boss) {
    totalBosses = 1;
    completedBosses = world.boss.status === 'completed' ? 1 : 0;
  } else if (world?.totalBosses !== undefined) {
    totalBosses = toCount(world.totalBosses);
    completedBosses = Math.min(totalBosses, toCount(world.completedBosses));
  }

  const completed = completedMissions + completedBosses;
  const total = totalMissions + totalBosses;

  return {
    completed,
    total,
    percent: total > 0 ? Math.round((completed / total) * 100) : 0,
    completedMissions,
    totalMissions,
    completedBosses,
    totalBosses,
    isComplete: total > 0 && completed >= total,
  };
}

module.exports = { getModuleProgress };

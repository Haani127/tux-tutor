const prisma = require('../../db');

/**
 * ActivityService — daily XP aggregation for profile activity surfaces.
 *
 * XP is stored as individual XpEvent rows (one per awarded mission), so daily
 * totals are summed in memory. Used by the public profile heatmap and the
 * private "my activity" endpoint.
 */

const ACTIVITY_WINDOW_DAYS = 365;

function startOfDay(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * Aggregates XP events into per-day totals for the trailing `days` days.
 *
 * @param {number} userId
 * @param {number} [days=365]
 * @returns {Promise<Array<{date: string, xp: number}>>} — days with XP > 0, ascending, "YYYY-MM-DD" keys.
 */
async function getDailyXpActivity(userId, days = ACTIVITY_WINDOW_DAYS) {
  const windowDays = Number.isFinite(Number(days)) && Number(days) > 0 ? Math.min(Number(days), 365) : ACTIVITY_WINDOW_DAYS;
  const since = startOfDay(new Date());
  since.setDate(since.getDate() - (windowDays - 1));

  const events = await prisma.xpEvent.findMany({
    where: { userId, createdAt: { gte: since } },
    select: { createdAt: true, amount: true },
    orderBy: { createdAt: 'asc' },
  });

  const totalsByDate = new Map();
  for (const event of events) {
    const day = startOfDay(event.createdAt);
    const key = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
    totalsByDate.set(key, (totalsByDate.get(key) ?? 0) + (Number(event.amount) || 0));
  }

  return Array.from(totalsByDate.entries())
    .filter(([, xp]) => xp > 0)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, xp]) => ({ date, xp }));
}

module.exports = {
  getDailyXpActivity,
  ACTIVITY_WINDOW_DAYS,
};

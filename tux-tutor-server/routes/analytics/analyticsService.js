const prisma = require('../../db');
const { summarizeMissionEvents } = require('./analyticsMetrics');

async function getAnalyticsData({ days = 30 } = {}) {
  const safeDays = Math.min(90, Math.max(1, Math.floor(Number(days) || 30)));
  const since = new Date(Date.now() - safeDays * 24 * 60 * 60 * 1000);
  const events = await prisma.missionEvent.findMany({
    where: { createdAt: { gte: since } },
    select: {
      userId: true,
      missionId: true,
      event: true,
      metadata: true,
      createdAt: true,
      mission: {
        select: { id: true, title: true, world: true, worldRef: { select: { name: true } } },
      },
    },
    orderBy: { createdAt: 'asc' },
  });
  return summarizeMissionEvents(events, { days: safeDays });
}

module.exports = { getAnalyticsData };

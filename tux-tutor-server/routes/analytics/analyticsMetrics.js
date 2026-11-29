function summarizeMissionEvents(events, { days = 30, now = new Date() } = {}) {
  const missions = new Map();
  const failures = new Map();
  const dailyUsers = new Map();
  const cutoff = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);

  for (const event of events) {
    const date = new Date(event.createdAt);
    if (!Number.isFinite(date.getTime())) continue;
    const day = date.toISOString().slice(0, 10);
    if (!dailyUsers.has(day)) dailyUsers.set(day, new Set());
    dailyUsers.get(day).add(event.userId);

    if (date < cutoff || !event.mission) continue;
    const key = event.mission.id;
    if (!missions.has(key)) {
      missions.set(key, {
        missionId: key,
        title: event.mission.title,
        world: event.mission.worldRef?.name || event.mission.world || 'Unassigned',
        starts: 0,
        completions: 0,
        hints: 0,
        failures: 0,
        abandoned: 0,
        completionSeconds: [],
      });
    }
    const row = missions.get(key);
    if (event.event === 'started') row.starts += 1;
    if (event.event === 'completed') {
      row.completions += 1;
      const seconds = Number(event.metadata?.elapsedSeconds);
      if (Number.isFinite(seconds) && seconds >= 0) row.completionSeconds.push(seconds);
    }
    if (event.event === 'hint_used') row.hints += 1;
    if (event.event === 'failed_validation') {
      row.failures += 1;
      const reason = event.metadata?.reason || 'validator_failed';
      failures.set(reason, (failures.get(reason) || 0) + 1);
    }
    if (event.event === 'abandoned') row.abandoned += 1;
  }

  const missionMetrics = [...missions.values()].map((row) => ({
    ...row,
    completionRate: row.starts ? Math.round((row.completions / row.starts) * 100) : 0,
    dropOff: Math.max(0, row.starts - row.completions),
    averageSeconds: row.completionSeconds.length
      ? Math.round(row.completionSeconds.reduce((sum, seconds) => sum + seconds, 0) / row.completionSeconds.length)
      : null,
  })).sort((a, b) => a.world.localeCompare(b.world) || a.missionId - b.missionId);

  const dailyActiveUsers = [...dailyUsers.entries()]
    .filter(([day]) => new Date(`${day}T00:00:00.000Z`) >= cutoff)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, users]) => ({ date, users: users.size }));

  const commonFailures = [...failures.entries()]
    .map(([reason, count]) => ({ reason, count }))
    .sort((a, b) => b.count - a.count || a.reason.localeCompare(b.reason));

  return { days, missions: missionMetrics, commonFailures, dailyActiveUsers };
}

module.exports = { summarizeMissionEvents };

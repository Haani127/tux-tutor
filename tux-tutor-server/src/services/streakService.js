/**
 * streakService — Streak freeze rules and pure helpers.
 *
 * A learner earns one streak freeze per week (banked on the User, max
 * MAX_STREAK_FREEZES). When the learner misses a day, the freeze is spent
 * automatically during daily-mission completion so the streak carries instead
 * of resetting to zero.
 *
 * Pure helpers only (no Prisma/IO) so they stay trivially unit-testable and
 * shared by the dashboard (grant) and mission completion (consume) paths.
 */

const STREAK_FREEZE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_STREAK_FREEZES = 2;

/** Normalizes any date-ish value to a local midnight Date. */
function toLocalDate(value) {
  if (!value) return null;
  let d = null;
  if (value instanceof Date) {
    d = value;
  } else if (typeof value === 'string') {
    // Local YYYYMMDD strings (streak bookkeeping format) need manual parsing.
    if (/^\d{8}$/.test(value)) {
      d = new Date(
        parseInt(value.slice(0, 4), 10),
        parseInt(value.slice(4, 6), 10) - 1,
        parseInt(value.slice(6, 8), 10)
      );
    } else {
      d = new Date(value);
    }
  }
  if (!d || Number.isNaN(d.getTime())) return null;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/**
 * A new freeze is grantable once a week has elapsed since the last grant
 * (or since the account creation for the initial weekly freeze).
 */
function isStreakFreezeGrantDue(lastFreezeGrantedAt, createdAt = null, now = new Date()) {
  const lastGrantMs = lastFreezeGrantedAt
    ? new Date(lastFreezeGrantedAt).getTime()
    : createdAt
      ? new Date(createdAt).getTime()
      : null;
  if (!Number.isFinite(lastGrantMs)) return false;
  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime();
  return nowMs - lastGrantMs >= STREAK_FREEZE_WEEK_MS;
}

/**
 * Decides the streak state after a daily-mission completion, spending a
 * streak freeze when the user missed a day since their last daily completion.
 *
 * @param {object} params
 * @param {number} [params.streakCurrent]       Current streak value.
 * @param {number} [params.streakBest]          Best streak ever recorded.
 * @param {string|Date|null} [params.lastDailyCompletedDate] Local YYYYMMDD string or Date of last daily completion.
 * @param {number} [params.streakFreezes]       Banked freezes (0..MAX). Defaults to the initial 1.
 * @param {boolean} [params.isDailyMission]    Whether the completed mission was the daily mission.
 * @param {boolean} [params.notCompletedToday] Whether the daily mission was not completed before today.
 * @param {Date} [params.now]                    Reference date (injectable for tests).
 * @returns {{ newStreakCurrent: number, newStreakBest: number, streakIncremented: boolean, streakFreezeUsed: boolean, streakFreezesAfter: number }}
 */
function resolveStreakAfterCompletion({
  streakCurrent = 0,
  streakBest = 0,
  lastDailyCompletedDate = null,
  streakFreezes = 1,
  isDailyMission = false,
  notCompletedToday = false,
  now = new Date(),
} = {}) {
  const freezes = Number(streakFreezes ?? 1) || 0;
  const banked = freezes > 0 ? freezes : 0;

  let newStreakCurrent = Number(streakCurrent) || 0;
  let newStreakBest = Number(streakBest) || 0;
  let streakIncremented = false;
  let streakFreezeUsed = false;

  if (isDailyMission && notCompletedToday) {
    const lastDate = toLocalDate(lastDailyCompletedDate);
    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const diffDays = lastDate
      ? Math.round((todayMidnight - lastDate) / (1000 * 60 * 60 * 24))
      : 1;

    if (!lastDailyCompletedDate) {
      // First ever daily completion.
      newStreakCurrent = (Number(streakCurrent) || 0) + 1;
      streakIncremented = true;
    } else if (diffDays === 1) {
      // Consecutive day.
      newStreakCurrent = (Number(streakCurrent) || 0) + 1;
      streakIncremented = true;
    } else if (diffDays > 1) {
      // Missed at least one day → freeze if available, else reset.
      if (banked > 0) {
        streakFreezeUsed = true;
        newStreakCurrent = (Number(streakCurrent) || 0) + 1;
        streakIncremented = true;
      } else {
        newStreakCurrent = 1;
      }
      streakIncremented = true;
    } else {
      newStreakCurrent = Number(streakCurrent) || 1;
    }

    newStreakBest = Math.max(newStreakBest, newStreakCurrent);
  }

  const streakFreezesAfter = streakFreezeUsed
    ? Math.max(0, freezes - 1)
    : freezes;

  return {
    newStreakCurrent,
    newStreakBest,
    streakIncremented,
    streakFreezeUsed,
    streakFreezesAfter,
  };
}

module.exports = {
  STREAK_FREEZE_WEEK_MS,
  MAX_STREAK_FREEZES,
  isStreakFreezeGrantDue,
  resolveStreakAfterCompletion,
};

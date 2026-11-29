/**
 * activityHeatmap.js — pure helpers for the 12-month learning activity heatmap.
 *
 * Heatmap inputs: an ascending list of `{ date: 'YYYY-MM-DD', xp: number }`
 * entries (days with XP > 0) plus an optional reference date. Output: one
 * column per month for the trailing `months` months, each column holding
 * vertically-stacked week rows (Sunday-first) of day cells.
 */

export const ACTIVITY_WINDOW_DAYS = 365;

export const HEATMAP_MONTHS = 12;

const MONTH_LABELS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

function pad(n) {
  return String(n).padStart(2, '0');
}

function dateKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function keyToDate(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/**
 * XP severity tiers for heatmap cell intensity (0 = inactive).
 */
export function getHeatmapLevel(xp) {
  const value = Number(xp) || 0;
  if (value <= 0) return 0;
  if (value >= 100) return 3;
  if (value >= 40) return 2;
  return 1;
}

/**
 * Builds one column of week rows for a given month.
 * Weeks start on Sunday; cells before the 1st simply do not exist.
 *
 * @param {number} year
 * @param {number} month — 0-based month index
 * @param {Map<string, number>} xpByDate
 * @returns {{ key: string, label: string, year: number, weeks: Array<Array<{ date: string, xp: number }>> }}
 */
function buildMonthColumn(year, month, xpByDate) {
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDow = new Date(year, month, 1).getDay(); // 0 = Sunday

  const weekMap = new Map();
  for (let day = 1; day <= daysInMonth; day += 1) {
    const absolute = firstDow + day - 1; // days since the Sunday on/before the 1st
    const weekIndex = Math.floor(absolute / 7);
    const dayOffset = absolute % 7;
    const date = new Date(year, month, day);
    const key = dateKey(date);
    if (!weekMap.has(weekIndex)) weekMap.set(weekIndex, []);
    weekMap.get(weekIndex)[dayOffset] = { date: key, xp: xpByDate.get(key) ?? 0 };
  }

  const weeks = Array.from(weekMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([, cells]) => cells);

  const monthKey = `${year}-${pad(month + 1)}`;
  return {
    key: monthKey,
    label: MONTH_LABELS[month],
    year,
    weeks,
  };
}

/**
 * Builds the trailing heatmap columns (oldest → newest).
 *
 * @param {Array<{date: string, xp: number}>} activity — ascending days with XP > 0
 * @param {object} [options]
 * @param {number} [options.months=12]
 * @param {Date} [options.today]
 * @returns {Array<object>} month columns with week rows of day cells
 */
export function buildActivityMonths(activity = [], { months = HEATMAP_MONTHS, today = new Date() } = {}) {
  const xpByDate = new Map();
  for (const entry of Array.isArray(activity) ? activity : []) {
    if (entry && typeof entry.date === 'string') xpByDate.set(entry.date, Number(entry.xp) || 0);
  }

  const columns = [];
  for (let i = months - 1; i >= 0; i -= 1) {
    const date = new Date(today.getFullYear(), today.getMonth() - i, 1);
    columns.push(buildMonthColumn(date.getFullYear(), date.getMonth(), xpByDate));
  }
  return columns;
}

/**
 * Flattens heatmap columns into an ordered list of day cells for the window,
 * oldest → newest, for date formatting in the activity feed.
 *
 * @param {Array<object>} columns
 * @returns {Array<{date: string, xp: number}>}
 */
export function flattenActivityDays(columns = []) {
  const days = [];
  for (const column of columns) {
    for (const week of column.weeks ?? []) {
      for (const cell of week) {
        if (cell) days.push(cell);
      }
    }
  }
  return days;
}

/**
 * Formats a "YYYY-MM-DD" key as a short human date, e.g. "Nov 26".
 */
export function formatShortDate(key) {
  const date = keyToDate(key);
  return `${MONTH_LABELS[date.getMonth()]} ${date.getDate()}`;
}

export function formatFullDate(key) {
  const date = keyToDate(key);
  return `${MONTH_LABELS[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
}

/**
 * badgeData.js — badge catalogue and unlock rules for the Badges page.
 *
 * Every badge derives its state from the same `userStats` object built from
 * UserProgressContext in BadgesPage.jsx. No badge is hardcoded as earned.
 */

/* Category accents used for borders, glows and progress fills on the
   dark Badges page. */
export const CATEGORY_COLORS = {
  progress: '#F59E0B',     // gold
  modules: '#0E9A77',      // green
  streaks: '#5E6AD2',      // blue
  bosses: '#EF4444',       // red
  performance: '#22D3EE',  // cyan
  secret: '#7C5CFC',       // purple
};

export const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'progress', label: 'Progress' },
  { id: 'modules', label: 'Modules' },
  { id: 'streaks', label: 'Streaks' },
  { id: 'bosses', label: 'Bosses' },
  { id: 'performance', label: 'Performance' },
  { id: 'secret', label: 'Secret' },
];

/* ── helpers ──────────────────────────────────────────────────────────── */

function worldFor(worlds, orderIndex) {
  return (worlds ?? []).find((w) => Number(w.orderIndex ?? w.id) === orderIndex);
}

function moduleProgress(worlds, orderIndex) {
  const missions = worldFor(worlds, orderIndex)?.missions ?? [];
  return {
    current: missions.filter((m) => m.status === 'completed').length,
    required: missions.length || 1,
  };
}

function moduleEarned(worlds, orderIndex) {
  const world = worldFor(worlds, orderIndex);
  const missions = world?.missions ?? [];
  return missions.length > 0 && missions.every((m) => m.status === 'completed');
}

function bestStreak(stats) {
  return Math.max(Number(stats.currentStreak) || 0, Number(stats.bestStreak) || 0);
}

function perfectQuizRun(stats) {
  const scores = (stats.missionStats ?? []).map((m) => m.score).filter((s) => typeof s === 'number');
  let run = 0;
  let best = 0;
  for (const score of scores) {
    run = score >= 100 ? run + 1 : 0;
    if (run > best) best = run;
  }
  return best;
}

const clamp = (n) => Math.max(0, Math.min(100, Math.round(n * 100)));

/* ── catalogue (24 badges) ───────────────────────────────────────────── */

export const badges = [
  /* ── Progress ─────────────────────────────────────────────────────── */
  {
    id: 'hatchling', name: 'Hatchling', description: 'Reach Level 1', icon: '🐣',
    category: 'progress', rarity: 'common', isSecret: false,
    checkEarned: (s) => (s.level ?? 1) >= 1,
    getProgress: (s) => ({
      current: s.level ?? 1, required: 1,
      label: `Level ${s.level ?? 1} / 1`, percent: 100,
    }),
  },
  {
    id: 'penguin-jr', name: 'Penguin Jr.', description: 'Reach Level 5', icon: '🐧',
    category: 'progress', rarity: 'common', isSecret: false,
    checkEarned: (s) => (s.level ?? 1) >= 5,
    getProgress: (s) => {
      const current = s.level ?? 1;
      return { current, required: 5, label: `Level ${current} / 5`, percent: clamp(current / 5) };
    },
  },
  {
    id: 'tux-warrior', name: 'Tux Warrior', description: 'Reach Level 10', icon: '🛡️',
    category: 'progress', rarity: 'rare', isSecret: false,
    checkEarned: (s) => (s.level ?? 1) >= 10,
    getProgress: (s) => {
      const current = s.level ?? 1;
      return { current, required: 10, label: `Level ${current} / 10`, percent: clamp(current / 10) };
    },
  },
  {
    id: 'shell-god', name: 'Shell God', description: 'Reach Level 20', icon: '👑',
    category: 'progress', rarity: 'legendary', isSecret: false,
    checkEarned: (s) => (s.level ?? 1) >= 20,
    getProgress: (s) => {
      const current = s.level ?? 1;
      return { current, required: 20, label: `Level ${current} / 20`, percent: clamp(current / 20) };
    },
  },

  /* ── Modules (world orderIndex → badge) ───────────────────────────── */
  ...[
    { id: 'shell-starter', name: 'Shell Starter', description: 'Complete Terminal Shell', icon: '⌨️', world: 1, rarity: 'common' },
    { id: 'file-wizard', name: 'File Wizard', description: 'Complete Files & Directories', icon: '📁', world: 2, rarity: 'common' },
    { id: 'permission-lord', name: 'Permission Lord', description: 'Complete Permissions', icon: '🔐', world: 4, rarity: 'rare' },
    { id: 'process-master', name: 'Process Master', description: 'Complete Processes', icon: '⚙️', world: 5, rarity: 'rare' },
    { id: 'net-ninja', name: 'Net Ninja', description: 'Complete Networking', icon: '🌐', world: 6, rarity: 'rare' },
    { id: 'script-sorcerer', name: 'Script Sorcerer', description: 'Complete Bash Scripting', icon: '📜', world: 7, rarity: 'legendary' },
  ].map((m) => ({
    ...m,
    category: 'modules', isSecret: false,
    checkEarned: (s) => moduleEarned(s.worlds, m.world),
    getProgress: (s) => {
      const { current, required } = moduleProgress(s.worlds, m.world);
      return {
        current, required,
        label: `${current} / ${required} missions`,
        percent: clamp(current / required),
      };
    },
  })),

  /* ── Streaks (current OR best unlocks) ────────────────────────────── */
  ...[
    { id: 'first-flame', name: 'First Flame', description: '1-day streak', icon: '🔥', days: 1, rarity: 'common' },
    { id: 'on-fire', name: 'On Fire', description: '7-day streak', icon: '🔥', days: 7, rarity: 'rare' },
    { id: 'unstoppable', name: 'Unstoppable', description: '30-day streak', icon: '💥', days: 30, rarity: 'legendary' },
    { id: 'legendary', name: 'Legendary', description: '100-day streak', icon: '🌟', days: 100, rarity: 'legendary' },
  ].map((b) => ({
    ...b,
    category: 'streaks', isSecret: false,
    checkEarned: (s) => bestStreak(s) >= b.days,
    getProgress: (s) => {
      const current = Number(s.currentStreak) || 0;
      return {
        current, required: b.days,
        label: `${current} / ${b.days} days`,
        percent: clamp(current / b.days),
      };
    },
  })),

  /* ── Bosses ───────────────────────────────────────────────────────── */
  {
    id: 'bug-slayer', name: 'Bug Slayer', description: 'Defeat your first boss', icon: '🐛',
    category: 'bosses', rarity: 'common', isSecret: false,
    checkEarned: (s) => (s.bossesDefeated ?? 0) >= 1,
    getProgress: (s) => {
      const current = s.bossesDefeated ?? 0;
      return { current, required: 1, label: `${current} / 1 bosses`, percent: clamp(current / 1) };
    },
  },
  {
    id: 'dragon-tamer', name: 'Dragon Tamer', description: 'Defeat 5 bosses', icon: '🐉',
    category: 'bosses', rarity: 'rare', isSecret: false,
    checkEarned: (s) => (s.bossesDefeated ?? 0) >= 5,
    getProgress: (s) => {
      const current = s.bossesDefeated ?? 0;
      return { current, required: 5, label: `${current} / 5 bosses`, percent: clamp(current / 5) };
    },
  },
  {
    id: 'boss-destroyer', name: 'Boss Destroyer', description: 'Defeat every boss', icon: '💀',
    category: 'bosses', rarity: 'legendary', isSecret: false,
    checkEarned: (s) => s.totalBosses > 0 && (s.bossesDefeated ?? 0) >= s.totalBosses,
    getProgress: (s) => {
      const current = s.bossesDefeated ?? 0;
      const required = s.totalBosses || 1;
      return { current, required, label: `${current} / ${required} bosses`, percent: clamp(current / required) };
    },
  },

  /* ── Performance (mission metadata) ───────────────────────────────── */
  {
    id: 'no-hints', name: 'No Hints', description: 'Finish a mission without hints', icon: '🚫',
    category: 'performance', rarity: 'rare', isSecret: false,
    checkEarned: (s) => (s.missionStats ?? []).some((m) => m.completed && m.hintUsed === false),
    getProgress: (s) => {
      const done = (s.missionStats ?? []).filter((m) => m.completed).length;
      return { current: done, required: 1, label: `${done} / 1 clean run`, percent: clamp(done) };
    },
  },
  {
    id: 'speed-runner', name: 'Speed Runner', description: 'Finish a mission in under 60s', icon: '⚡',
    category: 'performance', rarity: 'rare', isSecret: false,
    checkEarned: (s) => (s.missionStats ?? []).some((m) => m.completed && m.timeTaken > 0 && m.timeTaken < 60),
    getProgress: (s) => {
      const best = Math.min(...(s.missionStats ?? []).filter((m) => m.completed).map((m) => m.timeTaken).filter(Boolean));
      const current = Number.isFinite(best) ? best : 0;
      return { current, required: 60, label: current ? `${current}s best / 60s` : 'No timed run yet', percent: clamp(current / 60) };
    },
  },
  {
    id: 'perfectionist', name: 'Perfectionist', description: 'Score 100% on 5 quizzes in a row', icon: '🎯',
    category: 'performance', rarity: 'legendary', isSecret: false,
    checkEarned: (s) => perfectQuizRun(s) >= 5,
    getProgress: (s) => {
      const current = perfectQuizRun(s);
      return { current, required: 5, label: `${current} / 5 perfect quizzes`, percent: clamp(current / 5) };
    },
  },
  {
    id: 'xp-hoarder', name: 'XP Hoarder', description: 'Accumulate 1,000 total XP', icon: '💎',
    category: 'performance', rarity: 'common', isSecret: false,
    checkEarned: (s) => (s.xp ?? 0) >= 1000,
    getProgress: (s) => {
      const current = s.xp ?? 0;
      return { current, required: 1000, label: `${current} / 1,000 XP`, percent: clamp(current / 1000) };
    },
  },

  /* ── Secret (hidden until unlocked) ───────────────────────────────── */
  {
    id: 'sudo-make-me', name: 'sudo make me', description: "Type 'sudo' 10 times", icon: '🔑',
    category: 'secret', rarity: 'legendary', isSecret: true,
    checkEarned: (s) => (s.sudoCount ?? 0) >= 10,
    getProgress: (s) => ({
      current: s.sudoCount ?? 0, required: 10,
      label: `${s.sudoCount ?? 0} / 10`, percent: clamp((s.sudoCount ?? 0) / 10),
    }),
  },
  {
    id: 'rm-rf-whoops', name: 'rm -rf whoops', description: 'Fail a mission 3 times before passing', icon: '😬',
    category: 'secret', rarity: 'legendary', isSecret: true,
    checkEarned: (s) => (s.failureCount ?? 0) >= 3,
    getProgress: (s) => ({
      current: s.failureCount ?? 0, required: 3,
      label: `${s.failureCount ?? 0} / 3`, percent: clamp((s.failureCount ?? 0) / 3),
    }),
  },
  {
    id: 'night-owl', name: 'Night Owl', description: 'Complete a mission between 12am–4am', icon: '🦉',
    category: 'secret', rarity: 'rare', isSecret: true,
    checkEarned: (s) => s.nightOwl === true,
    getProgress: (s) => ({
      current: s.nightOwl ? 1 : 0, required: 1,
      label: s.nightOwl ? 'Unlocked' : 'Hidden', percent: s.nightOwl ? 100 : 0,
    }),
  },
];

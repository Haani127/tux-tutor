/**
 * worldThemes.js — Visual themes for each World zone in the Tux Tutor learning path.
 *
 * Tuned for the light Apple surface language: white cards, hairline borders,
 * and a muted accent per module used only on small elements (tag, node, path).
 */

/**
 * @typedef {Object} WorldTheme
 * @property {number} id
 * @property {string} slug
 * @property {string} zoneTag
 * @property {string} bgGradient
 * @property {string} cardBg
 * @property {string} borderColor
 * @property {string} borderHover
 * @property {string} accent
 * @property {string} accentHover
 * @property {string} accentGlow
 * @property {string} pathStroke
 * @property {string} pathGlow
 * @property {string} headerColor
 * @property {string} tagBg
 */

export const WORLD_THEMES = {
  // World 1: Linux Basics (muted emerald)
  1: {
    id: 1,
    slug: 'basics',
    zoneTag: 'MODULE 01 · TERMINAL SHELL',
    bgGradient: 'linear-gradient(180deg, var(--color-bg-secondary) 0%, var(--color-bg-base) 72%)',
    cardBg: 'var(--color-bg-surface)',
    borderColor: 'var(--color-border-subtle)',
    borderHover: 'var(--color-border-hover)',
    accent: '#0F7B5F',
    accentHover: '#0B6650',
    accentGlow: 'rgba(15, 123, 95, 0.18)',
    pathStroke: '#1E8E63',
    pathGlow: 'rgba(30, 142, 99, 0.28)',
    headerColor: '#0F7B5F',
    tagBg: 'rgba(15, 123, 95, 0.08)',
  },

  // World 2: Files & Directories (muted ocean blue)
  2: {
    id: 2,
    slug: 'files',
    zoneTag: 'MODULE 02 · FILESYSTEM HIERARCHY',
    bgGradient: 'linear-gradient(180deg, var(--color-bg-secondary) 0%, var(--color-bg-base) 72%)',
    cardBg: 'var(--color-bg-surface)',
    borderColor: 'var(--color-border-subtle)',
    borderHover: 'var(--color-border-hover)',
    accent: '#0B6EA8',
    accentHover: '#095A8A',
    accentGlow: 'rgba(11, 110, 168, 0.18)',
    pathStroke: '#1B7FB8',
    pathGlow: 'rgba(27, 127, 184, 0.28)',
    headerColor: '#0B6EA8',
    tagBg: 'rgba(11, 110, 168, 0.08)',
  },

  // World 3: Text Processing (muted violet)
  3: {
    id: 3,
    slug: 'pipes',
    zoneTag: 'MODULE 03 · STREAMS & PIPELINES',
    bgGradient: 'linear-gradient(180deg, var(--color-bg-secondary) 0%, var(--color-bg-base) 72%)',
    cardBg: 'var(--color-bg-surface)',
    borderColor: 'var(--color-border-subtle)',
    borderHover: 'var(--color-border-hover)',
    accent: '#6D4AAE',
    accentHover: '#5A3B93',
    accentGlow: 'rgba(109, 74, 174, 0.18)',
    pathStroke: '#7C5CBF',
    pathGlow: 'rgba(124, 92, 191, 0.28)',
    headerColor: '#6D4AAE',
    tagBg: 'rgba(109, 74, 174, 0.08)',
  },

  // World 4: Permissions (muted amber)
  4: {
    id: 4,
    slug: 'permissions',
    zoneTag: 'MODULE 04 · ACCESS & PERMISSIONS',
    bgGradient: 'linear-gradient(180deg, var(--color-bg-secondary) 0%, var(--color-bg-base) 72%)',
    cardBg: 'var(--color-bg-surface)',
    borderColor: 'var(--color-border-subtle)',
    borderHover: 'var(--color-border-hover)',
    accent: '#A16207',
    accentHover: '#854D0E',
    accentGlow: 'rgba(161, 98, 7, 0.16)',
    pathStroke: '#B7791F',
    pathGlow: 'rgba(183, 121, 31, 0.26)',
    headerColor: '#A16207',
    tagBg: 'rgba(161, 98, 7, 0.08)',
  },

  // World 5: Processes (muted teal)
  5: {
    id: 5,
    slug: 'processes',
    zoneTag: 'MODULE 05 · DAEMONS & RUNTIME',
    bgGradient: 'linear-gradient(180deg, var(--color-bg-secondary) 0%, var(--color-bg-base) 72%)',
    cardBg: 'var(--color-bg-surface)',
    borderColor: 'var(--color-border-subtle)',
    borderHover: 'var(--color-border-hover)',
    accent: '#0F766E',
    accentHover: '#0B5F58',
    accentGlow: 'rgba(15, 118, 110, 0.18)',
    pathStroke: '#12857B',
    pathGlow: 'rgba(18, 133, 123, 0.28)',
    headerColor: '#0F766E',
    tagBg: 'rgba(15, 118, 110, 0.08)',
  },

  // World 6: Networking (muted indigo)
  6: {
    id: 6,
    slug: 'networking',
    zoneTag: 'MODULE 06 · PORTS & SOCKETS',
    bgGradient: 'linear-gradient(180deg, var(--color-bg-secondary) 0%, var(--color-bg-base) 72%)',
    cardBg: 'var(--color-bg-surface)',
    borderColor: 'var(--color-border-subtle)',
    borderHover: 'var(--color-border-hover)',
    accent: '#4F46E5',
    accentHover: '#4338CA',
    accentGlow: 'rgba(79, 70, 229, 0.16)',
    pathStroke: '#6366F1',
    pathGlow: 'rgba(99, 102, 241, 0.26)',
    headerColor: '#4F46E5',
    tagBg: 'rgba(79, 70, 229, 0.08)',
  },

  // World 7: Shell Scripting (muted rose)
  7: {
    id: 7,
    slug: 'scripting',
    zoneTag: 'MODULE 07 · SCRIPTING AUTOMATION',
    bgGradient: 'linear-gradient(180deg, var(--color-bg-secondary) 0%, var(--color-bg-base) 72%)',
    cardBg: 'var(--color-bg-surface)',
    borderColor: 'var(--color-border-subtle)',
    borderHover: 'var(--color-border-hover)',
    accent: '#BE123C',
    accentHover: '#9F1239',
    accentGlow: 'rgba(190, 18, 60, 0.16)',
    pathStroke: '#D33A5C',
    pathGlow: 'rgba(211, 58, 92, 0.26)',
    headerColor: '#BE123C',
    tagBg: 'rgba(190, 18, 60, 0.08)',
  },

  // World 8: System Administration (brand crimson)
  8: {
    id: 8,
    slug: 'sysadmin',
    zoneTag: 'MODULE 08 · ROOT FORTRESS',
    bgGradient: 'linear-gradient(180deg, var(--color-bg-secondary) 0%, var(--color-bg-base) 72%)',
    cardBg: 'var(--color-bg-surface)',
    borderColor: 'var(--color-border-subtle)',
    borderHover: 'var(--color-border-hover)',
    accent: '#B42318',
    accentHover: '#912018',
    accentGlow: 'rgba(180, 35, 24, 0.16)',
    pathStroke: '#C4362B',
    pathGlow: 'rgba(196, 54, 43, 0.26)',
    headerColor: '#B42318',
    tagBg: 'rgba(180, 35, 24, 0.08)',
  },
};

/**
 * Returns the theme for a given world index, with a safe fallback.
 * @param {number} [orderIndex=1]
 * @returns {WorldTheme}
 */
export function getWorldTheme(orderIndex = 1) {
  return WORLD_THEMES[orderIndex] || WORLD_THEMES[1];
}

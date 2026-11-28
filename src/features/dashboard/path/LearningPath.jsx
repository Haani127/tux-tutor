// Icons: lucide-react only — do not mix libraries
import React, { useState } from 'react';
import { Route } from 'lucide-react';
import WorldBanner from './WorldBanner';
import styles from './LearningPath.module.css';

/**
 * LearningPath — The centerpiece Duolingo-style learning roadmap.
 * Maps all worlds to themed, gamified zones with winding snake mission paths.
 *
 * @param {object[]} worlds — array of world objects from /api/dashboard
 */
export default function LearningPath({ worlds = [] }) {
  // Keep every module closed on initial page load; learners open the one they need.
  const [expandedIds, setExpandedIds] = useState(() => new Set());

  const toggleWorld = (id) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const completedWorldsCount = worlds.filter(
    (w) =>
      w.unlocked &&
      w.missions.length > 0 &&
      w.missions.every((m) => m.status === 'completed') &&
      (!w.boss || w.boss.status === 'completed')
  ).length;

  return (
    <div className={styles.container}>
      {/* ── Roadmap Summary ─────────────────────────────────────────── */}
      <div className={styles.headerArea}>
        <div className={styles.pathBreadcrumb} data-testid="path-breadcrumb">
          <Route size={14} strokeWidth={2.2} className={styles.pathIcon} aria-hidden="true" />
          <span>Linux Mastery Path</span>
        </div>

        <p className={styles.subtitle} data-testid="path-subtitle">
          Build real Linux skills — one mission at a time.
          {worlds.length > 0 && (
            <span className={styles.statusSummary} data-testid="modules-cleared-summary">
              {' '}· <strong className={styles.clearedCount}>{completedWorldsCount}</strong> of{' '}
              {worlds.length} Modules Cleared
            </span>
          )}
        </p>
      </div>

      {/* ── Themed World Banners with Winding Paths ──────────────────── */}
      <div className={styles.worldList} role="list" aria-label="Learning worlds">
        {worlds.map((world) => (
          <div key={world.id} role="listitem">
            <WorldBanner
              world={world}
              isExpanded={expandedIds.has(world.id)}
              onToggle={() => toggleWorld(world.id)}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

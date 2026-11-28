// Icons: lucide-react only — do not mix libraries
import React from 'react';
import AppShell from '../../components/layout/AppShell';
import LearningPath from './path/LearningPath';
import StreakStat from './rail/StreakStat';
import LevelXp from './rail/LevelXp';
import MissionStats from './rail/MissionStats';
import TodaysMission from './rail/TodaysMission';
import WeeklyLeaderboard from './rail/WeeklyLeaderboard';
import NextWorldProgress from './rail/NextWorldProgress';
import TuxModel from '../../components/TuxModel';
import Button from '../../components/ui/Button';
import Skeleton from '../../components/ui/Skeleton';
import { useDashboardData } from './useDashboardData';
import { clearStoredAuth } from '../../utils/auth';
import { RefreshCw, LogIn } from 'lucide-react';
import styles from './DashboardPage.module.css';

/**
 * DashboardPage — the three-column Duolingo-style learning path dashboard.
 *
 * Layout:
 *  Sidebar (via AppShell) | Learning path | Stats rail
 */
export default function DashboardPage() {
  const { data, loading, error, refetch } = useDashboardData();

  /* ── Loading State ──────────────────────────────────────────────────── */
  if (loading) {
    const loadingRail = (
      <div className={styles.loadingRail} aria-hidden="true">
        <div className={styles.loadingRailCard}>
          <div className={styles.loadingRailHeader}>
            <Skeleton width={130} height={11} radius={999} />
            <Skeleton width={92} height={26} radius={999} />
          </div>
          <div className={styles.loadingRailTags}>
            <Skeleton width={88} height={24} radius={999} />
            <Skeleton width={62} height={24} radius={999} />
          </div>
          <Skeleton width="58%" height={20} radius={7} />
          <Skeleton width="86%" height={13} radius={6} />
          <Skeleton width={72} height={12} radius={6} />
          <Skeleton width="100%" height={42} radius={999} />
        </div>
        <div className={styles.loadingRailSection}>
          <Skeleton width={86} height={11} radius={999} />
          <div className={styles.loadingStats}>
            {[0, 1, 2].map((item) => (
              <div className={styles.loadingMetric} key={item}>
                <Skeleton width="60%" height={24} radius={7} />
                <Skeleton width="84%" height={10} radius={5} />
              </div>
            ))}
          </div>
        </div>
        <div className={styles.loadingRailDivider} />
        <div className={styles.loadingRailSection}>
          <Skeleton width={108} height={11} radius={999} />
          <Skeleton width="64%" height={20} radius={7} />
          <Skeleton width="100%" height={8} radius={999} />
          <Skeleton width="56%" height={12} radius={6} />
        </div>
        <div className={styles.loadingRailDivider} />
        <div className={styles.loadingRailSection}>
          <Skeleton width={66} height={11} radius={999} />
          <Skeleton width="42%" height={18} radius={7} />
          <Skeleton width="60%" height={12} radius={6} />
        </div>
      </div>
    );

    return (
      <AppShell rail={loadingRail}>
        <div className={styles.loadingState} role="status" aria-live="polite" aria-busy="true">
          <span className="visually-hidden">Loading your learning path…</span>
          <div className={styles.loadingHero} aria-hidden="true">
            <Skeleton width={142} height={11} radius={999} />
            <Skeleton width="88%" height={16} radius={7} />
          </div>
          <div className={styles.loadingStack} aria-hidden="true">
            {Array.from({ length: 8 }, (_, item) => (
              <div className={styles.loadingWorld} key={item}>
                <div className={styles.loadingWorldMeta}>
                  <Skeleton width={112} height={10} radius={999} />
                  <Skeleton width={100} height={25} radius={999} />
                </div>
                <div className={styles.loadingWorldHeading}>
                  <div className={styles.loadingWorldTitle}>
                    <Skeleton width={148} height={21} radius={7} />
                    <div className={styles.loadingProgressRow}>
                      <Skeleton height={8} radius={999} />
                      <Skeleton width={24} height={11} radius={6} />
                    </div>
                    <Skeleton width="46%" height={12} radius={6} />
                  </div>
                  <Skeleton width={52} height={54} radius={14} />
                  <Skeleton width={20} height={20} radius={6} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </AppShell>
    );
  }

  /* ── Error State ────────────────────────────────────────────────────── */
  if (error || !data) {
    const isAuthError =
      error?.toLowerCase().includes('token') ||
      error?.toLowerCase().includes('unauthorized') ||
      error?.toLowerCase().includes('401') ||
      error?.toLowerCase().includes('sign in');

    return (
      <AppShell>
        <div className={styles.errorState} role="alert">
          <TuxModel size={80} animate={false} />
          <h2 className={styles.errorTitle}>Failed to Load Learning Path</h2>
          <p className={styles.errorMessage}>{error || 'The server could not be reached.'}</p>
          <div className={styles.errorActions}>
            <Button variant="primary" onClick={refetch}>
              <RefreshCw size={14} />
              <span>Retry Connection</span>
            </Button>
            {isAuthError && (
              <Button
                variant="secondary"
                onClick={() => {
                  clearStoredAuth();
                  window.location.href = '/';
                }}
              >
                <LogIn size={14} />
                <span>Sign In Again</span>
              </Button>
            )}
          </div>
        </div>
      </AppShell>
    );
  }

  /* ── Right Rail ─────────────────────────────────────────────────────── */
  const dailyMission = data?.dailyMission ?? data?.todaysMission;
  const worlds = data?.worlds ?? [];

  const completedIds = new Set();
  for (const w of worlds) {
    if (Array.isArray(w.missions)) {
      for (const m of w.missions) {
        if (m.status === 'completed') completedIds.add(Number(m.id));
      }
    }
    if (w.boss && w.boss.status === 'completed') {
      completedIds.add(Number(w.boss.id));
    }
  }

  const isCompleted =
    dailyMission?.completed !== undefined
      ? Boolean(dailyMission.completed)
      : dailyMission?.id
      ? completedIds.has(Number(dailyMission.id))
      : false;

  const rail = (
    <>
      <TodaysMission
        mission={dailyMission}
        streak={data?.streak?.current ?? 0}
        isCompleted={isCompleted}
      />
      <div className={styles.railDivider} aria-hidden="true" />
      <MissionStats />
      <div className={styles.railDivider} aria-hidden="true" />
      <LevelXp />
      <div className={styles.railDivider} aria-hidden="true" />
      <StreakStat />
      <div className={styles.railDivider} aria-hidden="true" />
      <WeeklyLeaderboard entries={data?.leaderboard} />
      <div className={styles.railDivider} aria-hidden="true" />
      <NextWorldProgress nextWorld={data?.nextWorld} />
    </>
  );

  return (
    <AppShell rail={rail}>
      {/* Skip-to-content link for keyboard users */}
      <a href="#main-content" className={styles.skipLink}>
        Skip to main content
      </a>

      <LearningPath
        worlds={data?.worlds ?? []}
      />
    </AppShell>
  );
}

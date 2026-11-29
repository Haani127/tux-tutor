// Icons: lucide-react only — do not mix libraries
import React, { useEffect, useMemo, useRef, useState } from 'react';
import AppShell from '../../components/layout/AppShell';
import AchievementArtwork from '../../components/ui/AchievementArtwork';
import CountUp from '../../components/reactbits/CountUp';
import ProgressBar from '../../components/ui/ProgressBar';
import SegmentedControl from '../../components/ui/SegmentedControl';
import Toast from '../../components/ui/Toast';
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogPopup,
  AlertDialogTitle,
} from '../../components/ui/alert-dialog';
import { useUserProgress } from '../../context/userProgressStore';
import { Award, ChartNoAxesCombined, Check, Lock, Trophy } from 'lucide-react';
import { badges } from './badgeData';
import styles from './BadgesPage.module.css';
import { getStoredToken } from '../../utils/auth';
import { API_BASE } from '../../utils/api';

const FILTERS = ['All', 'Progression', 'Modules', 'Streaks', 'Challenges', 'Mastery'];
const FILTER_CATEGORIES = {
  Progression: ['progress'],
  Modules: ['modules'],
  Streaks: ['streaks'],
  Challenges: ['bosses', 'performance'],
  Mastery: ['secret'],
};
const RARITY_POINTS = { common: 10, rare: 25, epic: 50, legendary: 100 };
const RARITY_WEIGHT = { common: 0, rare: 1, epic: 2, legendary: 3 };

/* ── helpers ──────────────────────────────────────────────────────────── */

function formatDate(iso) {
  if (!iso) return 'on your learning journey';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'on your learning journey';
  return date.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' });
}

function RarityPill({ rarity }) {
  if (!rarity) return null;
  return (
    <span className={`${styles.rarity} ${styles[`rarity_${rarity}`]}`}>
      <span className={styles.rarityDot} aria-hidden="true" />
      {rarity.charAt(0).toUpperCase() + rarity.slice(1)}
    </span>
  );
}

function StatusLabel({ earned, hidden }) {
  return (
    <span className={earned ? styles.statusEarned : styles.statusLocked}>
      {earned ? <Check size={12} strokeWidth={2.4} /> : <Lock size={12} strokeWidth={2.1} />}
      {earned ? 'Earned' : hidden ? 'Hidden' : 'Locked'}
    </span>
  );
}

/* ── collectible achievement tile ────────────────────────────────────── */

function AchievementTile({ badge, earned, progress, hidden, onOpen }) {
  const percent = Math.min(100, Math.max(0, progress?.percent ?? 0));

  return (
    <button
      type="button"
      className={`${styles.tile} ${earned ? styles.tileEarned : styles.tileLocked}`}
      data-rarity={badge.rarity}
      data-earned={earned ? 'true' : 'false'}
      onClick={() => earned && onOpen(badge)}
      aria-disabled={!earned}
      aria-label={hidden ? 'Secret achievement, locked' : `${badge.name}, ${earned ? 'earned' : 'locked'}`}
    >
      <span className={styles.tileTop}>
        <AchievementArtwork badge={badge} earned={earned} size="md" showStatus={false} />
        <StatusLabel earned={earned} hidden={hidden} />
      </span>

      <span className={styles.tileMeta}>
        <span className={styles.tileName}>{hidden ? '???' : badge.name}</span>
        <span className={styles.tileDescription}>
          {hidden ? 'Keep learning to reveal this achievement' : badge.description}
        </span>
      </span>

      <span className={styles.tileFooter}>
        <RarityPill rarity={badge.rarity} />
      </span>

      {!earned && !hidden && (
        <span className={styles.tileProgress}>
          <span className={styles.progressLabel}>{progress?.label}</span>
          <ProgressBar
            value={percent}
            max={100}
            size="sm"
            tone="accent"
            label={`${badge.name} progress`}
          />
        </span>
      )}
    </button>
  );
}

/* ── achievement detail dialog ───────────────────────────────────────── */

function AchievementDetail({ badge, earned, progress, earnedAt, onClose }) {
  const percent = Math.min(100, Math.max(0, progress?.percent ?? 0));

  return (
    <AlertDialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <AlertDialogPopup bottomStickOnMobile={false}>
        <AlertDialogHeader className={styles.dialogHeader}>
          <AchievementArtwork badge={badge} earned={earned} size="lg" showStatus={false} />
          <AlertDialogTitle className={styles.dialogTitle}>{badge.name}</AlertDialogTitle>
          <AlertDialogDescription className={styles.dialogDescription}>
            {badge.description}
          </AlertDialogDescription>
          <div className={styles.dialogPills}>
            <RarityPill rarity={badge.rarity} />
            <span className={styles.categoryPill}>{badge.category}</span>
          </div>
        </AlertDialogHeader>

        <div className={styles.dialogBody}>
          <div className={styles.dialogRow}>
            <span>Status</span>
            <strong className={earned ? styles.dialogEarnedText : styles.dialogLockedText}>
              {earned ? 'Unlocked' : 'Locked'}
            </strong>
          </div>
          <div className={styles.dialogRow}>
            <span>Unlock requirement</span>
            <strong>{badge.description}</strong>
          </div>
          {progress && (
            <div className={styles.dialogProgress}>
              <div className={styles.dialogRow}>
                <span>Your progress</span>
                <strong>{progress.label}</strong>
              </div>
              <ProgressBar
                value={percent}
                max={100}
                size="md"
                tone="accent"
                label={`${badge.name} progress`}
              />
            </div>
          )}
          <div className={styles.dialogRow}>
            <span>Earned</span>
            <strong>{earned ? formatDate(earnedAt) : 'Not yet earned'}</strong>
          </div>
        </div>

        <AlertDialogFooter className={styles.dialogFooter}>
          <AlertDialogClose render={<button type="button" className={styles.dialogClose} />}>
            Close
          </AlertDialogClose>
        </AlertDialogFooter>
      </AlertDialogPopup>
    </AlertDialog>
  );
}

/* ── page ─────────────────────────────────────────────────────────────── */

export default function BadgesPage() {
  const progress = useUserProgress();
  const [activeFilter, setActiveFilter] = useState('All');
  const [selectedBadge, setSelectedBadge] = useState(null);
  const [toast, setToast] = useState(null);
  const [earnedDates, setEarnedDates] = useState({});
  const achievementSavesRef = useRef(new Set());

  useEffect(() => {
    progress?.refreshUserProgress?.({ silent: true, force: true });
  }, [progress?.refreshUserProgress]);

  const userStats = useMemo(() => {
    const worlds = progress?.worlds ?? [];
    const missionStats = progress?.data?.missionStats ?? [];

    return {
      level: progress?.user?.level ?? 1,
      xp: progress?.user?.xp ?? progress?.stats?.totalXp ?? 0,
      currentStreak: progress?.streak?.current ?? 0,
      bestStreak: progress?.streak?.best ?? 0,
      bossesDefeated: worlds.filter((w) => w.boss?.status === 'completed').length,
      totalBosses: worlds.filter((w) => w.boss).length,
      worlds,
      missionStats,
      sudoCount: progress?.data?.sudoCount ?? 0,
      failureCount: progress?.data?.failureCount ?? 0,
      nightOwl: progress?.data?.nightOwl === true,
    };
  }, [progress]);

  const derived = useMemo(
    () => badges.map((badge) => ({
      badge,
      earned: badge.checkEarned(userStats),
    })),
    [userStats]
  );

  const earnedIds = useMemo(
    () => derived.filter((item) => item.earned).map((item) => item.badge.id),
    [derived]
  );
  const earnedKey = earnedIds.join('|');
  const savedAchievements = progress?.data?.achievements ?? [];
  const savedBadgeIds = useMemo(
    () => new Set(savedAchievements.map((item) => item.badge)),
    [savedAchievements]
  );
  const savedBadgeKey = [...savedBadgeIds].sort().join('|');

  useEffect(() => {
    const dates = Object.fromEntries(
      savedAchievements.map((item) => [item.badge, item.earnedAt])
    );
    setEarnedDates(dates);
  }, [savedAchievements]);

  // Persist badges derived from badgeData.js to the user's Achievement rows.
  useEffect(() => {
    const token = getStoredToken();
    if (!token || !progress?.data) return;
    const badgesToSave = earnedIds.filter((id) => !savedBadgeIds.has(id));
    if (badgesToSave.length === 0) return;

    const saveKey = badgesToSave.slice().sort().join('|');
    if (achievementSavesRef.current.has(saveKey)) return;
    achievementSavesRef.current.add(saveKey);

    fetch(`${API_BASE}/api/dashboard/achievements`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ badges: badgesToSave }),
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.success) throw new Error(data.error || 'Could not save badges');
        setEarnedDates(Object.fromEntries(
          (data.achievements || []).map((item) => [item.badge, item.earnedAt])
        ));
        await progress.refreshUserProgress?.({ silent: true, force: true });
      })
      .catch((err) => {
        achievementSavesRef.current.delete(saveKey);
        console.warn('[BadgesPage] Could not save earned badges:', err);
      });
  }, [earnedKey, savedBadgeKey, progress?.data, progress?.refreshUserProgress]);

  /* Detect badges earned mid-session and surface the unlock toast. */
  const seenRef = useRef(null);
  useEffect(() => {
    const current = earnedKey ? earnedKey.split('|') : [];
    if (seenRef.current === null) {
      seenRef.current = new Set(current);
      return;
    }
    const fresh = current.filter((id) => !seenRef.current.has(id));
    seenRef.current = new Set(current);
    if (fresh.length === 0) return;

    setEarnedDates((prev) => {
      const next = { ...prev };
      const now = new Date().toISOString();
      fresh.forEach((id) => { if (!next[id]) next[id] = now; });
      return next;
    });
    setToast(badges.find((badge) => badge.id === fresh[0]) ?? null);
  }, [earnedKey]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const visible = useMemo(
    () => derived.filter(
      ({ badge }) =>
        activeFilter === 'All' ||
        (FILTER_CATEGORIES[activeFilter] ?? []).includes(badge.category)
    ),
    [derived, activeFilter]
  );

  const earnedCount = earnedIds.length;
  const completion = Math.round((earnedCount / badges.length) * 100);
  const achievementPoints = derived
    .filter((item) => item.earned)
    .reduce((sum, item) => sum + (RARITY_POINTS[item.badge.rarity] ?? 10), 0);

  /* Earned unlocks come first; the remaining slots show the next high-value
     milestones so the section always reflects real catalogue data. */
  const featured = useMemo(() => {
    const byRarity = (a, b) =>
      (RARITY_WEIGHT[b.badge.rarity] ?? 0) - (RARITY_WEIGHT[a.badge.rarity] ?? 0);
    const earnedItems = derived.filter((item) => item.earned).sort(byRarity);
    const nextItems = derived
      .filter((item) => !item.earned && !item.badge.isSecret)
      .sort(byRarity);
    return [...earnedItems, ...nextItems].slice(0, 3);
  }, [derived]);
  const allFeaturedEarned = featured.length > 0 && featured.every((item) => item.earned);
  const selectedEntry = selectedBadge
    ? derived.find((item) => item.badge.id === selectedBadge.id) ?? null
    : null;

  return (
    <AppShell>
      <main className={styles.page}>
        {/* A — Achievement overview */}
        <section className={styles.overview} aria-labelledby="achievements-heading">
          <div className={styles.overviewCopy}>
            <span className={styles.overline}>
              <Award size={13} strokeWidth={2} aria-hidden="true" />
              Your collection
            </span>
            <h1 id="achievements-heading" className={styles.title}>Achievements</h1>
            <p className={styles.subtitle}>
              A record of the skills you have mastered and the milestones still ahead.
            </p>
          </div>

          <div className={styles.summary} aria-label="Achievement summary">
            <div className={styles.summaryStats}>
              <div className={styles.summaryStat}>
                <CountUp to={earnedCount} className={styles.summaryValue} />
                <span className={styles.summaryLabel}>Earned</span>
              </div>
              <div className={styles.summaryStat}>
                <CountUp to={badges.length} className={styles.summaryValue} />
                <span className={styles.summaryLabel}>Available</span>
              </div>
              <div className={styles.summaryStat}>
                <CountUp to={achievementPoints} className={styles.summaryValue} />
                <span className={styles.summaryLabel}>Points</span>
              </div>
            </div>
            <div className={styles.summaryProgress}>
              <div className={styles.summaryProgressRow}>
                <span>
                  <ChartNoAxesCombined size={13} strokeWidth={2} aria-hidden="true" />
                  Collection progress
                </span>
                <strong>{completion}%</strong>
              </div>
              <ProgressBar value={completion} max={100} size="md" tone="accent" label="Achievement completion" />
            </div>
          </div>
        </section>

        {/* B — Featured achievements */}
        <section className={styles.featuredSection} aria-labelledby="featured-heading">
          <div className={styles.sectionHeading}>
            <h2 id="featured-heading">Featured achievements</h2>
            <span>{allFeaturedEarned ? 'Your proudest unlocks' : 'Your next milestones'}</span>
          </div>
          {featured.length ? (
            <div className={styles.featuredGrid}>
              {featured.map(({ badge, earned }) => (
                <button
                  key={badge.id}
                  type="button"
                  className={styles.featuredCard}
                  data-rarity={badge.rarity}
                  onClick={() => setSelectedBadge(badge)}
                  aria-label={`View ${badge.name} achievement`}
                >
                  <AchievementArtwork badge={badge} earned={earned} size="lg" showStatus={false} />
                  <span className={styles.featuredBody}>
                    <span className={styles.featuredName}>{badge.name}</span>
                    <span className={styles.featuredDescription}>{badge.description}</span>
                    <span className={styles.featuredMeta}>
                      <RarityPill rarity={badge.rarity} />
                      <StatusLabel earned={earned} />
                    </span>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className={styles.featuredEmpty}>
              <Trophy size={20} strokeWidth={1.8} aria-hidden="true" />
              <div>
                <strong>No featured achievements yet</strong>
                <span>Finish a mission or start a streak to claim your first one.</span>
              </div>
            </div>
          )}
        </section>

        {/* C + D — Categories and collection */}
        <section className={styles.collectionSection} aria-labelledby="collection-heading">
          <div className={styles.sectionHeading}>
            <h2 id="collection-heading">Achievement collection</h2>
            <span>{derived.length} achievements to discover</span>
          </div>

          <SegmentedControl
            options={FILTERS.map((filter) => ({ value: filter, label: filter }))}
            value={activeFilter}
            onChange={setActiveFilter}
            ariaLabel="Filter achievements by category"
            className={styles.filters}
          />

          {visible.length === 0 ? (
            <div className={styles.emptyState}>
              <Award size={26} strokeWidth={1.7} aria-hidden="true" />
              <p className={styles.emptyTitle}>No achievements here yet. Keep learning!</p>
              <p className={styles.emptyText}>Complete a mission to start your collection.</p>
            </div>
          ) : (
            <div className={styles.grid} key={activeFilter}>
              {visible.map(({ badge, earned }) => (
                <AchievementTile
                  key={badge.id}
                  badge={badge}
                  earned={earned}
                  progress={badge.getProgress(userStats)}
                  hidden={badge.isSecret && !earned}
                  onOpen={setSelectedBadge}
                />
              ))}
            </div>
          )}
        </section>
      </main>

      {toast && (
        <div className={styles.toastWrap}>
          <Toast
            tone="success"
            icon={Award}
            title="Achievement unlocked"
            onDismiss={() => setToast(null)}
          >
            {toast.name}
          </Toast>
        </div>
      )}

      {selectedEntry && (
        <AchievementDetail
          badge={selectedEntry.badge}
          earned={selectedEntry.earned}
          progress={selectedEntry.badge.getProgress(userStats)}
          earnedAt={earnedDates[selectedEntry.badge.id]}
          onClose={() => setSelectedBadge(null)}
        />
      )}
    </AppShell>
  );
}

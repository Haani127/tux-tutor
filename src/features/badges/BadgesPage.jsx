// Icons: lucide-react only — do not mix libraries
import React, { useEffect, useMemo, useRef, useState } from 'react';
import AppShell from '../../components/layout/AppShell';
import CountUp from '../../components/reactbits/CountUp';
import SpotlightCard from '../../components/reactbits/SpotlightCard';
import Modal from '../../components/ui/Modal';
import SegmentedControl from '../../components/ui/SegmentedControl';
import Toast from '../../components/ui/Toast';
import { useUserProgress } from '../../context/userProgressStore';
import { Check, Medal, Sparkles } from 'lucide-react';
import { badges, CATEGORY_COLORS } from './badgeData';
import styles from './BadgesPage.module.css';
import { getStoredToken } from '../../utils/auth';
import { API_BASE } from '../../utils/api';

const FILTERS = ['All', 'Progress', 'Modules', 'Streaks', 'Bosses', 'Performance', 'Secret'];

/* ── helpers ──────────────────────────────────────────────────────────── */

function formatDate(iso) {
  if (!iso) return 'on your learning journey';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'on your learning journey';
  return date.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' });
}

/* ── rarity pill ──────────────────────────────────────────────────────── */

function RarityPill({ rarity }) {
  if (!rarity) return null;
  return (
    <span className={`${styles.rarity} ${styles[`rarity_${rarity}`]}`}>
      {rarity === 'legendary' && <Sparkles size={10} aria-hidden="true" />}
      {rarity.charAt(0).toUpperCase() + rarity.slice(1)}
    </span>
  );
}

/* ── badge card ───────────────────────────────────────────────────────── */

function BadgeCard({ badge, userStats, onOpen }) {
  const earned = badge.checkEarned(userStats);
  const progress = badge.getProgress(userStats);
  const hidden = badge.isSecret && !earned;
  const color = CATEGORY_COLORS[badge.category];

  return (
    <SpotlightCard
      as="button"
      type="button"
      aria-disabled={!earned}
      onClick={() => earned && onOpen(badge)}
      className={`${styles.card} ${earned ? styles.cardEarned : styles.cardLocked}`}
      style={{ '--badge-color': color }}
      spotlightColor={earned ? color : 'transparent'}
      aria-label={hidden ? 'Secret badge, locked' : `${badge.name}, ${earned ? 'earned' : 'locked'}`}
    >
      {earned && (
        <span className={styles.earnedCheck} aria-hidden="true">
          <Check size={12} strokeWidth={3} />
        </span>
      )}

      <span className={`${styles.icon} ${!earned ? styles.iconLocked : ''}`} aria-hidden="true">
        {hidden ? '🔒' : badge.icon}
      </span>

      <span className={styles.name}>{hidden ? '???' : badge.name}</span>
      <span className={styles.description}>
        {hidden ? 'Keep playing to unlock' : badge.description}
      </span>

      {!earned && !hidden && (
        <span className={styles.progressWrap}>
          <span className={styles.progressTrack}>
            <span
              className={styles.progressFill}
              style={{ width: `${Math.min(100, Math.max(0, progress.percent))}%` }}
            />
          </span>
          <span className={styles.progressLabel}>{progress.label}</span>
        </span>
      )}
    </SpotlightCard>
  );
}

/* ── detail modal ─────────────────────────────────────────────────────── */

function BadgeDetailModal({ badge, earnedDates, onClose }) {
  const color = CATEGORY_COLORS[badge.category];

  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      ariaLabel={`${badge.name} badge details`}
      className={styles.modal}
    >
      <div className={styles.modalContent} style={{ '--badge-color': color }}>
        <span className={styles.modalIcon} aria-hidden="true">{badge.icon}</span>
        <h2 className={styles.modalTitle}>{badge.name}</h2>
        <p className={styles.modalDescription}>{badge.description}</p>

        <div className={styles.modalPills}>
          <RarityPill rarity={badge.rarity} />
          <span className={styles.categoryPill}>{badge.category}</span>
        </div>

        <div className={styles.modalDate}>
          <Medal size={14} aria-hidden="true" />
          <span>Earned {formatDate(earnedDates[badge.id])}</span>
        </div>
      </div>
    </Modal>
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
      ({ badge }) => activeFilter === 'All' || badge.category === activeFilter.toLowerCase()
    ),
    [derived, activeFilter]
  );

  const earnedCount = earnedIds.length;
  const rareBadgesEarned = derived.filter(({ badge, earned }) => earned && badge.rarity === 'rare').length;
  const showEmpty = visible.length === 0;

  return (
    <AppShell>
      <main className={styles.page}>
        <div className={styles.titleBlock}>
          <h1 className={styles.title}>Badges</h1>
          <p className={styles.subtitle}>
            Earn badges by completing missions, streaks &amp; boss battles
          </p>
        </div>

        <div className={styles.stats} aria-label="Badge statistics">
          <div className={styles.stat}>
            <CountUp to={earnedCount} className={`${styles.statValue} ${styles.statGold}`} />
            <span className={styles.statLabel}>Earned</span>
          </div>
          <div className={styles.stat}>
            <CountUp to={badges.length} className={styles.statValue} />
            <span className={styles.statLabel}>Total badges</span>
          </div>
          <div className={styles.stat}>
            <CountUp to={rareBadgesEarned} className={`${styles.statValue} ${styles.statAccent}`} />
            <span className={styles.statLabel}>Rare earned</span>
          </div>
        </div>

        <SegmentedControl
          options={FILTERS.map((filter) => ({ value: filter, label: filter }))}
          value={activeFilter}
          onChange={setActiveFilter}
          ariaLabel="Filter badges by category"
          className={styles.filters}
        />

        {showEmpty ? (
          <div className={styles.emptyState}>
            <span className={styles.emptyIcon} aria-hidden="true">🏅</span>
            <p className={styles.emptyTitle}>No badges here yet. Keep learning!</p>
            <p className={styles.emptyText}>Complete a mission to start your collection.</p>
          </div>
        ) : (
          <div className={styles.grid}>
            {visible.map(({ badge }) => (
              <BadgeCard
                key={badge.id}
                badge={badge}
                userStats={userStats}
                onOpen={setSelectedBadge}
              />
            ))}
          </div>
        )}
      </main>

      {toast && (
        <div className={styles.toastWrap}>
          <Toast
            tone="success"
            icon={Medal}
            title="Badge unlocked"
            onDismiss={() => setToast(null)}
          >
            {toast.name}
          </Toast>
        </div>
      )}

      {selectedBadge && (
        <BadgeDetailModal
          badge={selectedBadge}
          earnedDates={earnedDates}
          onClose={() => setSelectedBadge(null)}
        />
      )}
    </AppShell>
  );
}

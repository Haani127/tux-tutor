// Icons: lucide-react only — do not mix libraries
import AppShell from '../../components/layout/AppShell';
import CountUp from '../../components/reactbits/CountUp';
import { levelTitle } from '../../utils/levels';
import { useLeaderboard } from './useLeaderboard';
import {
  Crown,
  Flame,
  Medal,
  RefreshCw,
  Trophy,
  Users,
} from 'lucide-react';
import styles from './RankingPage.module.css';

/* ── helpers ──────────────────────────────────────────────────────────── */

/** Same initials rule as the Sidebar avatar: first letters of two words. */
function initialsOf(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || '?';
}

function formatXp(xp) {
  return Math.max(0, Number(xp) || 0).toLocaleString();
}

function placeLabel(rank) {
  if (rank === 1) return '1st';
  if (rank === 2) return '2nd';
  if (rank === 3) return '3rd';
  return `#${rank}`;
}

function enterDelay(ms) {
  return { '--enter-delay': `${ms}ms` };
}

/* ── period filter ────────────────────────────────────────────────────── */

/** A visibly unavailable period plus its hover/focus explanation. */
function DisabledPeriod({ id, label, hint }) {
  return (
    <span className={styles.segmentWrap} title={hint}>
      <button
        type="button"
        className={styles.segment}
        disabled
        aria-pressed="false"
        aria-label={`${label} — ${hint}`}
        aria-describedby={id}
      >
        {label}
      </button>
      <span id={id} role="tooltip" className={styles.tooltip}>
        {hint}
      </span>
    </span>
  );
}

/**
 * Presentational only. The API exposes an all-time total, so the weekly and
 * monthly options stay visibly unavailable instead of showing invented data.
 */
function PeriodControl() {
  return (
    <div className={styles.segmented} role="group" aria-label="Ranking period">
      <button
        type="button"
        className={`${styles.segment} ${styles.segmentActive}`}
        aria-pressed="true"
      >
        All time
      </button>

      <DisabledPeriod
        id="period-week-hint"
        label="This week"
        hint="Weekly XP isn’t tracked yet"
      />

      <DisabledPeriod
        id="period-month-hint"
        label="This month"
        hint="Monthly XP isn’t tracked yet"
      />
    </div>
  );
}

/* ── podium card ──────────────────────────────────────────────────────── */

function PodiumCard({ entry, index }) {
  const isFirst = entry.rank === 1;
  const PlaceIcon = isFirst ? Crown : Medal;

  return (
    <li
      className={[
        styles.podiumItem,
        styles[`podium${entry.rank}`],
      ].join(' ')}
      style={enterDelay(140 + index * 60)}
    >
      <article
        className={`${styles.podiumCard} ${
          entry.isCurrentUser ? styles.podiumYou : ''
        }`}
      >
        <span
          className={`${styles.podiumPlace} ${
            isFirst ? styles.podiumPlaceFirst : ''
          }`}
        >
          <PlaceIcon size={13} strokeWidth={2.2} aria-hidden="true" />
          {placeLabel(entry.rank)}
        </span>

        <span
          className={`${styles.podiumAvatar} ${
            isFirst ? styles.podiumAvatarFirst : ''
          }`}
          aria-hidden="true"
        >
          {initialsOf(entry.name)}
        </span>

        <div className={styles.podiumIdentity}>
          <span className={styles.podiumName}>
            {entry.name}
            {entry.isCurrentUser && <span className={styles.youPill}>You</span>}
          </span>

          <span className={styles.podiumMeta}>
            Level {entry.level} · {levelTitle(entry.level)}
            {entry.streak > 0 && (
              <>
                <span className={styles.metaDot} aria-hidden="true">
                  ·
                </span>
                <span className={styles.podiumStreak}>
                  <Flame size={11} strokeWidth={2.2} aria-hidden="true" />
                  {entry.streak}d streak
                </span>
              </>
            )}
          </span>
        </div>

        <span className={styles.podiumXp}>
          <CountUp
            to={entry.xp}
            separator=","
            className={styles.podiumXpValue}
          />
          <span className={styles.xpUnit}>XP</span>
        </span>
      </article>
    </li>
  );
}

/* ── ranked row ───────────────────────────────────────────────────────── */

function LeaderRow({ entry, index }) {
  const isYou = entry.isCurrentUser;

  return (
    <li
      className={`${styles.leaderRow} ${
        isYou ? styles.leaderRowYou : ''
      }`}
      style={enterDelay(Math.min(index, 9) * 30)}
      aria-current={isYou ? 'true' : undefined}
    >
      <span className={styles.rankNumber}>
        <span className={styles.srOnly}>Rank </span>
        {entry.rank}
      </span>

      <span
        className={`${styles.avatar} ${isYou ? styles.avatarYou : ''}`}
        aria-hidden="true"
      >
        {initialsOf(entry.name)}
      </span>

      <div className={styles.rowIdentity}>
        <span className={styles.rowNameLine}>
          <span className={styles.rowName}>{entry.name}</span>
          {isYou && <span className={styles.youPill}>You</span>}
        </span>

        <span className={styles.rowMeta}>
          <span
            className={styles.levelPillInline}
            aria-label={`Level ${entry.level}`}
          >
            Lv.{entry.level}
          </span>
          <span className={styles.rowTier}>{levelTitle(entry.level)}</span>
          {entry.streak > 0 && (
            <>
              <span className={styles.metaDot} aria-hidden="true">
                ·
              </span>
              <span className={styles.rowStreak}>
                <Flame size={10} strokeWidth={2.2} aria-hidden="true" />
                {entry.streak}d streak
              </span>
            </>
          )}
        </span>
      </div>

      <span className={styles.levelPill} aria-label={`Level ${entry.level}`}>
        Lv.{entry.level}
      </span>

      <span className={styles.rowXp}>
        <CountUp
          to={entry.xp}
          separator=","
          duration={0.9}
          className={styles.rowXpValue}
        />
        <span className={styles.xpUnit} aria-hidden="true">
          XP
        </span>
      </span>
    </li>
  );
}

/* ── loading ──────────────────────────────────────────────────────────── */

function LoadingState() {
  return (
    <div className={styles.loading} role="status" aria-live="polite">
      <span className={styles.srOnly}>Loading leaderboard…</span>

      <div className={styles.skeletonPodium} aria-hidden="true">
        <span className={styles.skeletonCard} />
        <span className={`${styles.skeletonCard} ${styles.skeletonFirst}`} />
        <span className={styles.skeletonCard} />
      </div>

      <span className={styles.skeletonHeading} aria-hidden="true" />

      <div className={styles.skeletonList} aria-hidden="true">
        {Array.from({ length: 6 }, (_, index) => (
          <span key={index} className={styles.skeletonRow} />
        ))}
      </div>
    </div>
  );
}

/* ── page ─────────────────────────────────────────────────────────────── */

export default function RankingPage() {
  const { entries, currentUser, total, loading, error, refetch } = useLeaderboard();

  const podium = entries.slice(0, 3);
  const ranked = entries.slice(3);

  const rankAhead =
    currentUser && currentUser.rank > 1 ? entries[currentUser.rank - 2] : null;
  const xpBehind = rankAhead
    ? Math.max(0, rankAhead.xp - currentUser.xp)
    : 0;

  const hasEntries = entries.length > 0;

  return (
    <AppShell>
      <div className={styles.page}>
        <header className={styles.hero}>
          <span className={styles.eyebrow}>
            <Trophy size={13} strokeWidth={2.4} aria-hidden="true" />
            Leaderboard
          </span>

          <h1 className={styles.title}>Top Learners</h1>
          <p className={styles.subtitle}>Ranked by total XP</p>

          <div className={styles.controlsRow}>
            <PeriodControl />

            {!loading && !error && hasEntries && (
              <span className={styles.heroCount}>
                <Users size={15} strokeWidth={2.2} aria-hidden="true" />
                <span>
                  <strong>
                    <CountUp to={total} />
                  </strong>{' '}
                  {total === 1 ? 'learner' : 'learners'}
                </span>
              </span>
            )}
          </div>
        </header>

        {loading && <LoadingState />}

        {!loading && error && (
          <div className={styles.stateCard} role="alert">
            <span className={styles.stateIcon} aria-hidden="true">
              <Trophy size={28} strokeWidth={1.8} />
            </span>
            <h2 className={styles.stateTitle}>Leaderboard unavailable</h2>
            <p className={styles.stateText}>{error}</p>
            <button
              type="button"
              className={styles.retryButton}
              onClick={refetch}
            >
              <RefreshCw size={14} strokeWidth={2.4} aria-hidden="true" />
              Try again
            </button>
          </div>
        )}

        {!loading && !error && !hasEntries && (
          <div className={styles.stateCard}>
            <span className={styles.stateIcon} aria-hidden="true">
              <Trophy size={28} strokeWidth={1.8} />
            </span>
            <h2 className={styles.stateTitle}>No rankings yet</h2>
            <p className={styles.stateText}>
              Complete a mission to earn XP and claim the first spot on the
              board.
            </p>
          </div>
        )}

        {!loading && !error && hasEntries && (
          <>
            <section
              className={styles.podiumSection}
              aria-labelledby="top-three-learners"
            >
              <h2 id="top-three-learners" className={styles.srOnly}>
                Top three learners
              </h2>
              <ol className={styles.podium}>
                {podium.map((entry, index) => (
                  <PodiumCard key={entry.id} entry={entry} index={index} />
                ))}
              </ol>
            </section>

            {ranked.length > 0 && (
              <section
                className={styles.listSection}
                aria-labelledby="all-learners"
              >
                <div className={styles.sectionHeading}>
                  <h2 id="all-learners" className={styles.sectionTitle}>
                    All learners
                  </h2>
                  <span className={styles.sectionCount}>
                    Ranks {ranked[0].rank}–{total} of {total}
                  </span>
                </div>

                <ol
                  className={styles.listCard}
                  start={ranked[0].rank}
                  aria-label={`Learners ranked ${ranked[0].rank} to ${total}`}
                >
                  {ranked.map((entry, index) => (
                    <LeaderRow key={entry.id} entry={entry} index={index} />
                  ))}
                </ol>
              </section>
            )}

            {currentUser && (
              <aside
                className={styles.yourRankBar}
                aria-label="Your rank summary"
              >
                <span className={styles.barAvatar} aria-hidden="true">
                  {initialsOf(currentUser.name)}
                </span>

                <div className={styles.barIdentity}>
                  <span className={styles.barKicker}>Your rank</span>
                  <span className={styles.barName}>{currentUser.name}</span>
                  <span className={styles.barHint}>
                    {rankAhead
                      ? `${formatXp(xpBehind)} XP to #${rankAhead.rank}`
                      : 'Top of the board'}
                  </span>
                </div>

                <div className={styles.barStats}>
                  <span className={styles.barStat}>
                    <span className={styles.barStatValue}>
                      #{currentUser.rank}
                    </span>
                    <span className={styles.barStatLabel}>Rank</span>
                  </span>

                  <span className={styles.barDivider} aria-hidden="true" />

                  <span className={styles.barStat}>
                    <span className={styles.barStatValue}>
                      Lv.{currentUser.level}
                    </span>
                    <span className={styles.barStatLabel}>Level</span>
                  </span>

                  <span className={styles.barDivider} aria-hidden="true" />

                  <span className={styles.barStat}>
                    <span className={styles.barStatValue}>
                      <CountUp to={currentUser.xp} separator="," />
                      <span className={styles.barXpUnit}> XP</span>
                    </span>
                    <span className={styles.barStatLabel}>XP</span>
                  </span>
                </div>
              </aside>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}

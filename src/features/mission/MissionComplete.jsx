// Icons: lucide-react only — do not mix libraries
import RippleButton from '../../components/ui/RippleButton';
import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { Zap, Flame, Award, ArrowRight, Check } from 'lucide-react';
import TuxModel from '../../components/TuxModel';
import ShareMenu from '../profile/ShareMenu';
import { useUserProgress } from '../../context/userProgressStore';
import {
  XP_PER_LEVEL,
  calculateLevelFromXp,
  calculateXpToNext,
} from '../../utils/progressState';
import { levelTitle as getLevelTitle } from '../../utils/levels';
import styles from './MissionComplete.module.css';

const EASE_APPLE = [0.22, 1, 0.36, 1];
const FOCUSABLE =
  'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * MissionComplete — celebration sheet shown when all mission objectives and
 * validation pass. Displays Tux, awarded XP, streak, rank progress, and the
 * next-step actions.
 */
export default function MissionComplete({ result, mission, onNextMission }) {
  const navigate = useNavigate();
  const progress = useUserProgress();
  const reduceMotion = useReducedMotion();
  const titleId = useId();
  const cardRef = useRef(null);

  const isAlreadyCompleted = Boolean(
    result?.alreadyCompleted || (result?.xpAwarded === 0 && result?.message)
  );
  const xpEarned = Number(result?.xpAwarded) || 0;
  const streak = Number(result?.streak ?? progress?.user?.streak) || 0;
  const newLevel = Number(result?.newLevel ?? progress?.user?.level) || 1;
  const level = Math.max(1, newLevel);
  const rankTitle = result?.levelTitle || getLevelTitle(level);
  const totalXp = Math.max(0, Number(result?.totalXp ?? progress?.user?.xp) || 0);
  const withinLevelXp = totalXp % XP_PER_LEVEL;
  const levelProgress = Math.min(100, (withinLevelXp / XP_PER_LEVEL) * 100);
  const xpToNext = calculateXpToNext(totalXp);
  const previousLevel = calculateLevelFromXp(
    Math.max(0, totalXp - (isAlreadyCompleted ? 0 : xpEarned))
  );
  const leveledUp = level > previousLevel;
  const nextMission = result?.nextMission;
  const isBoss = mission?.type === 'boss';
  const user = progress?.user ?? {};
  const shareUrl =
    typeof window === 'undefined'
      ? ''
      : user.username
        ? `${window.location.origin}/u/${encodeURIComponent(user.username)}`
        : window.location.origin;

  // Keep the celebration modal contained: lock the page scroll, move focus into
  // the sheet, and trap Tab so keyboard users cannot fall behind the overlay.
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    cardRef.current?.focus({ preventScroll: true });

    const handleKeyDown = (event) => {
      if (event.key !== 'Tab') return;
      const card = cardRef.current;
      if (!card) return;

      const focusable = Array.from(card.querySelectorAll(FOCUSABLE)).filter(
        (node) => node.offsetParent !== null || node === document.activeElement
      );
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (document.activeElement === card) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
        return;
      }
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  const reveal = (delay) =>
    reduceMotion
      ? { initial: false, animate: { opacity: 1, y: 0 }, transition: { duration: 0 } }
      : {
          initial: { opacity: 0, y: 10 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.4, ease: EASE_APPLE, delay },
        };

  const subtitle = isAlreadyCompleted
    ? 'Already completed — no XP awarded this time.'
    : isBoss
      ? `You cleared every stage of the ${mission?.worldName || 'world'} challenge.`
      : null;

  return createPortal(
    <motion.div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      initial={reduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: reduceMotion ? 0 : 0.25, ease: EASE_APPLE }}
    >
      <motion.div
        ref={cardRef}
        className={styles.card}
        tabIndex={-1}
        initial={
          reduceMotion ? false : { opacity: 0, scale: 0.96, y: 18 }
        }
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={
          reduceMotion
            ? { duration: 0 }
            : { type: 'spring', stiffness: 280, damping: 26, mass: 0.9 }
        }
      >
        {/* Achievement artwork */}
        <motion.div
          className={styles.mascotStage}
          initial={
            reduceMotion ? false : { opacity: 0, scale: 0.72, y: 10 }
          }
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={
            reduceMotion
              ? { duration: 0 }
              : {
                  type: 'spring',
                  stiffness: 240,
                  damping: 17,
                  mass: 0.9,
                  delay: 0.08,
                }
          }
        >
          <TuxModel
            size={124}
            animate
            interactive
            style={{ filter: 'drop-shadow(0 16px 22px rgba(0, 0, 0, 0.45))' }}
          />
          <span className={styles.mascotBadge} aria-hidden="true">
            <Check size={12} strokeWidth={3} />
          </span>
        </motion.div>

        {/* Header */}
        <motion.header className={styles.header} {...reveal(0.14)}>
          <div className={styles.eyebrowRow}>
            <span className={styles.eyebrow}>Mission Completed</span>
            {mission?.worldName ? (
              <>
                <span className={styles.eyebrowDot} aria-hidden="true" />
                <span className={styles.eyebrowMeta}>
                  World {mission.worldOrderIndex || 1}
                </span>
              </>
            ) : null}
          </div>
          <h2 id={titleId} className={styles.title}>
            {mission?.title || 'Terminal Mastery'}
          </h2>
          {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
        </motion.header>

        {/* Rewards */}
        <motion.div className={styles.statsGrid} {...reveal(0.2)}>
          <div className={`${styles.statCard} ${styles.xpCard}`}>
            <div className={styles.statTop}>
              <span className={styles.statLabel}>XP Earned</span>
              <Zap size={15} className={styles.statIcon} aria-hidden="true" />
            </div>
            <motion.div
              className={styles.valueRow}
              animate={reduceMotion ? undefined : { scale: [1, 1.06, 1] }}
              transition={
                reduceMotion
                  ? undefined
                  : { duration: 0.55, delay: 0.62, ease: 'easeInOut' }
              }
            >
              <span className={styles.xpAmount}>
                {isAlreadyCompleted ? '0' : `+${xpEarned}`}
              </span>
              <span className={`${styles.unit} ${styles.xpUnit}`}>XP</span>
            </motion.div>
          </div>

          <div className={styles.statCard}>
            <div className={styles.statTop}>
              <span className={styles.statLabel}>Active Streak</span>
              <Flame size={15} className={styles.statIcon} aria-hidden="true" />
            </div>
            <div className={styles.valueRow}>
              <span className={styles.statAmount}>{streak}</span>
              <span className={styles.unit}>
                {streak === 1 ? 'Day' : 'Days'}
              </span>
            </div>
          </div>
        </motion.div>

        {/* Rank progression */}
        <motion.section
          className={styles.rankCard}
          aria-label="Rank progression"
          {...reveal(0.26)}
        >
          <div className={styles.rankRow}>
            <span className={styles.rankIcon} aria-hidden="true">
              <Award size={18} />
            </span>
            <div className={styles.rankInfo}>
              <span className={styles.rankLabel}>Current Rank</span>
              <span className={styles.rankValue}>
                Level {level} <span className={styles.rankDot}>·</span>{' '}
                {rankTitle}
              </span>
            </div>
            {leveledUp ? (
              <span className={styles.levelUpBadge}>Level up</span>
            ) : null}
          </div>

          <div
            className={styles.progressTrack}
            role="progressbar"
            aria-label={`Level ${level} progress`}
            aria-valuenow={withinLevelXp}
            aria-valuemin={0}
            aria-valuemax={XP_PER_LEVEL}
            aria-valuetext={`${withinLevelXp} of ${XP_PER_LEVEL} XP toward level ${level + 1}`}
          >
            <motion.span
              className={styles.progressFill}
              initial={reduceMotion ? false : { width: 0 }}
              animate={{ width: `${levelProgress}%` }}
              transition={
                reduceMotion
                  ? { duration: 0 }
                  : { duration: 0.9, delay: 0.36, ease: EASE_APPLE }
              }
            />
          </div>
          <div className={styles.progressFoot}>
            <span>
              {withinLevelXp} / {XP_PER_LEVEL} XP
            </span>
            <span>
              {xpToNext} XP to Level {level + 1}
            </span>
          </div>
        </motion.section>

        {/* Actions */}
        <motion.div className={styles.actions} {...reveal(0.32)}>
          {nextMission ? (
            <RippleButton
              type="button"
              className={styles.primaryBtn}
              onClick={() => onNextMission(nextMission.id)}
            >
              <span>Next Mission</span>
              <ArrowRight size={16} aria-hidden="true" />
            </RippleButton>
          ) : (
            <RippleButton
              type="button"
              className={styles.primaryBtn}
              onClick={() => navigate('/dashboard')}
            >
              <span>Continue Learning</span>
              <ArrowRight size={16} aria-hidden="true" />
            </RippleButton>
          )}

          {!isAlreadyCompleted ? (
            <div className={styles.shareAction}>
              <ShareMenu
                url={shareUrl}
                label="Share Achievement"
                cardData={{
                  name: user.displayName || user.name || user.username,
                  rank: progress?.data?.leaderboardRank,
                  level: newLevel || user.level,
                  xp: result?.totalXp ?? user.xp,
                  streak,
                  worldCompleted: isBoss
                    ? mission?.worldName || 'a world'
                    : undefined,
                }}
              />
            </div>
          ) : null}

          <RippleButton
            type="button"
            className={styles.backBtn}
            onClick={() => navigate('/dashboard')}
          >
            <span>Back to Learning Path</span>
          </RippleButton>
        </motion.div>
      </motion.div>
    </motion.div>,
    document.body
  );
}

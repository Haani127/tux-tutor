// Icons: lucide-react only — do not mix libraries
import RippleButton from '../../components/ui/RippleButton';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  Check,
  Crown,
  Route,
  ShieldCheck,
  Trophy,
  Zap,
} from 'lucide-react';
import { useUserProgress } from '../../context/userProgressStore';
import { getModuleProgress } from '../../utils/progressState';
import { badges as badgeCatalogue } from '../badges/badgeData';
import styles from './BossVictory.module.css';

const EASE_APPLE = [0.22, 1, 0.36, 1];

// World-specific mastery copy; the first boss is the filesystem hierarchy trial.
const MASTERY_PHRASES = {
  1: 'the Linux filesystem hierarchy',
  2: 'files and directories',
  3: 'text processing',
  4: 'permissions',
  5: 'processes and services',
  6: 'networking',
  7: 'shell scripting',
  8: 'system administration',
};
const FOCUSABLE =
  'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Restrained, deterministic gold particles — no random layout between renders.
const PARTICLES = Array.from({ length: 14 }, (_, index) => {
  const angle = (index / 14) * Math.PI * 2 + 0.32;
  const distance = 88 + (index % 4) * 34;
  return {
    id: index,
    x: Math.round(Math.cos(angle) * distance),
    y: Math.round(Math.sin(angle) * distance),
    size: 3 + (index % 3),
    delay: 0.4 + (index % 5) * 0.045,
    duration: 1.05 + (index % 3) * 0.18,
    opacity: index % 2 === 0 ? 0.9 : 0.5,
  };
});

/** "World 1 Boss: Terminal Navigation Trial" → "Terminal Navigation Trial". */
function getTrialName(mission) {
  const raw = String(mission?.title || '').trim();
  if (!raw) return `${mission?.worldName || 'Module'} Trial`;

  const stripped = raw
    .replace(/^world\s+\d+\s+boss\s*[:\-–—]\s*/i, '')
    .replace(/^boss\s*[:\-–—]\s*/i, '')
    .trim();

  if (!stripped || stripped === raw) {
    return `${mission?.worldName || 'Module'} Trial`;
  }
  return stripped;
}

/**
 * Counts from 0 to `target` with a short ease-out. Returns the target
 * immediately when animations are disabled.
 */
function useCountUp(target, { delay = 0, duration = 1100, enabled = true } = {}) {
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (!enabled || duration <= 0) return undefined;

    let frame = 0;
    let startedAt = 0;
    const timer = window.setTimeout(() => {
      const step = (now) => {
        if (!startedAt) startedAt = now;
        const progress = Math.min(1, (now - startedAt) / duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        setValue(Math.round(target * eased));
        if (progress < 1) frame = window.requestAnimationFrame(step);
      };
      frame = window.requestAnimationFrame(step);
    }, delay);

    return () => {
      window.clearTimeout(timer);
      window.cancelAnimationFrame(frame);
    };
  }, [target, delay, duration, enabled]);

  // Reduced motion (or a zero duration) skips the count entirely.
  if (!enabled || duration <= 0) return target;
  return value;
}

/**
 * BossVictory — a full-screen, cinematic celebration for Boss Challenges.
 *
 * Deliberately separate from the regular mission celebration: no Tux scene,
 * no shared mission sheet, and no "click anywhere" dismissal. The screen only
 * mounts after the server confirms the boss validation proof, so XP is never
 * awarded twice.
 */
export default function BossVictory({ result, mission }) {
  const navigate = useNavigate();
  const progress = useUserProgress();
  const reduceMotion = useReducedMotion();
  const titleId = useId();
  const stageRef = useRef(null);

  const alreadyCompleted = Boolean(result?.alreadyCompleted);
  const xpEarned = Math.max(0, Number(result?.xpAwarded) || 0);
  const displayedXp = useCountUp(xpEarned, {
    delay: reduceMotion ? 0 : 620,
    duration: reduceMotion ? 0 : 1100,
    enabled: !reduceMotion,
  });

  const worlds = progress?.worlds ?? [];
  const currentWorld = worlds.find(
    (world) => Number(world.id) === Number(mission?.worldId)
  );

  // The victory screen only exists after this boss passed validation. Override
  // a stale dashboard snapshot so the module summary is always truthful.
  const moduleWorld = currentWorld
    ? {
        ...currentWorld,
        boss: {
          ...(currentWorld.boss ?? { id: mission?.id }),
          status: 'completed',
        },
      }
    : null;
  const moduleProgress = moduleWorld
    ? getModuleProgress(moduleWorld)
    : { completed: 1, total: 1, percent: 100 };

  const nextWorld = worlds.find(
    (world) =>
      Number(world.orderIndex) === Number(mission?.worldOrderIndex) + 1
  );
  const fallbackNextMission =
    nextWorld?.missions?.find((entry) => entry.status !== 'locked') ??
    nextWorld?.missions?.[0] ??
    null;
  const nextMission = result?.nextMission ?? fallbackNextMission;

  const trialName = getTrialName(mission);
  const worldName = mission?.worldName || 'this module';
  const masteryPhrase =
    MASTERY_PHRASES[Number(mission?.worldOrderIndex)] || worldName;
  const masteryMessage = `You have mastered ${masteryPhrase}.`;

  const totalStages = mission?.steps?.length || 0;

  let bossesDefeated = worlds.filter(
    (world) => world.boss?.status === 'completed'
  ).length;
  if (currentWorld && currentWorld.boss?.status !== 'completed') {
    bossesDefeated += 1;
  }
  const totalBosses = worlds.filter((world) => world.boss).length || bossesDefeated;

  // Badge identities come from the shared catalogue and its live unlock rules.
  // The current boss is counted as cleared even if the dashboard snapshot is
  // one refresh behind the completion response.
  const earnedBossBadges = useMemo(() => {
    const stats = {
      level: Number(progress?.user?.level) || 1,
      xp: Number(progress?.user?.xp ?? progress?.stats?.totalXp) || 0,
      currentStreak: Number(progress?.streak?.current) || 0,
      bestStreak: Number(progress?.streak?.best) || 0,
      bossesDefeated,
      totalBosses,
      worlds: progress?.worlds ?? [],
      missionStats: progress?.data?.missionStats ?? [],
      sudoCount: progress?.data?.sudoCount ?? 0,
      failureCount: progress?.data?.failureCount ?? 0,
      nightOwl: progress?.data?.nightOwl === true,
    };
    return badgeCatalogue
      .filter((badge) => badge.category === 'bosses' && badge.checkEarned?.(stats))
      .slice(0, 2)
      .map((badge) => ({ id: badge.id, icon: Trophy, label: badge.name }));
  }, [progress, bossesDefeated, totalBosses]);

  const achievements = [
    ...earnedBossBadges,
    { id: 'module', icon: ShieldCheck, label: 'Module Cleared' },
  ];
  if (!nextMission) {
    achievements.push({ id: 'path', icon: Crown, label: 'Path Complete' });
  }

  // Lock the page behind the celebration and keep keyboard focus inside it.
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    stageRef.current?.focus({ preventScroll: true });

    const handleKeyDown = (event) => {
      if (event.key !== 'Tab') return;
      const stage = stageRef.current;
      if (!stage) return;

      const focusable = Array.from(stage.querySelectorAll(FOCUSABLE)).filter(
        (node) => node.offsetParent !== null || node === document.activeElement
      );
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (document.activeElement === stage) {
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

  const reveal = (delay, distance = 12) =>
    reduceMotion
      ? {
          initial: false,
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0 },
        }
      : {
          initial: { opacity: 0, y: distance },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.55, ease: EASE_APPLE, delay },
        };

  const overlay = (
    <motion.div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      initial={reduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: reduceMotion ? 0 : 0.5, ease: EASE_APPLE }}
    >
      <div className={styles.ambient} aria-hidden="true" />

      {!reduceMotion && (
        <div className={styles.particles} aria-hidden="true">
          {PARTICLES.map((particle) => (
            <motion.span
              key={particle.id}
              className={styles.particle}
              style={{
                width: `${particle.size}px`,
                height: `${particle.size}px`,
              }}
              initial={{ x: 0, y: 0, opacity: 0, scale: 0.6 }}
              animate={{
                x: particle.x,
                y: particle.y,
                opacity: [0, particle.opacity, 0],
                scale: [0.6, 1, 0.4],
              }}
              transition={{
                duration: particle.duration,
                delay: particle.delay,
                ease: 'easeOut',
              }}
            />
          ))}
        </div>
      )}

      <motion.span
        className={styles.horizon}
        aria-hidden="true"
        initial={reduceMotion ? false : { scaleX: 0, opacity: 0 }}
        animate={
          reduceMotion ? { opacity: 0 } : { scaleX: 1, opacity: [0, 0.7, 0] }
        }
        transition={{ duration: 1.15, delay: 0.12, ease: EASE_APPLE }}
      />

      <div ref={stageRef} className={styles.stage} tabIndex={-1}>
        <header className={styles.topBar}>
          <span className={styles.brand}>
            <span className={styles.brandDot} aria-hidden="true" />
            TUX TUTOR
          </span>
          <span className={styles.topMeta}>
            Module {String(mission?.worldOrderIndex || 1).padStart(2, '0')}
          </span>
        </header>

        <motion.div
          className={styles.emblemWrap}
          initial={reduceMotion ? false : { opacity: 0, scale: 0.62, y: 14 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={
            reduceMotion
              ? { duration: 0 }
              : {
                  type: 'spring',
                  stiffness: 220,
                  damping: 16,
                  mass: 0.9,
                  delay: 0.14,
                }
          }
        >
          <span className={styles.emblemHalo} aria-hidden="true" />
          <span className={styles.emblemRing} aria-hidden="true" />
          <span className={styles.emblemRingInner} aria-hidden="true" />
          <svg
            className={styles.emblemCore}
            viewBox="0 0 80 92"
            role="img"
            aria-label="Boss defeated emblem"
          >
            <defs>
              <linearGradient
                id="bossVictoryGold"
                x1="10"
                y1="4"
                x2="70"
                y2="88"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0" stopColor="#ffe7ae" />
                <stop offset="0.45" stopColor="#f0b429" />
                <stop offset="1" stopColor="#b87a12" />
              </linearGradient>
            </defs>
            <path
              d="M40 4 72 16v28c0 22-14 36-32 44C22 80 8 66 8 44V16Z"
              fill="url(#bossVictoryGold)"
            />
            <path
              d="M40 12 64 21v23c0 17-10.5 29-24 36C26.5 73 16 61 16 44V21Z"
              fill="#15120a"
            />
            <path
              d="m28 45 8 8 17-19"
              fill="none"
              stroke="url(#bossVictoryGold)"
              strokeWidth="6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </motion.div>

        <motion.h1 id={titleId} className={styles.heading} {...reveal(0.3)}>
          <span>Boss</span>{' '}
          <span className={styles.headingGold}>Defeated</span>
        </motion.h1>

        <motion.p className={styles.trial} {...reveal(0.4, 8)}>
          {trialName}
        </motion.p>

        <motion.p className={styles.message} {...reveal(0.47, 8)}>
          {masteryMessage}
        </motion.p>

        <motion.div className={styles.xpBlock} {...reveal(0.56)}>
          <span className={styles.xpGlow} aria-hidden="true" />
          {/* Decorative count-up: the results panel carries the real XP text
              and the live region announces the total once. */}
          <div className={styles.xpRow} aria-hidden="true">
            <Zap className={styles.xpIcon} size={22} />
            <span className={styles.xpPlus}>+</span>
            <span className={styles.xpValue}>{displayedXp}</span>
            <span className={styles.xpUnit}>XP</span>
          </div>
          <span className={styles.xpCaption}>
            {alreadyCompleted
              ? 'Already completed — no XP awarded'
              : 'Boss reward earned'}
          </span>
        </motion.div>

        <motion.span
          className={styles.divider}
          aria-hidden="true"
          {...reveal(0.66, 0)}
        />

        <motion.section
          className={styles.results}
          aria-label="Boss challenge results"
          {...reveal(0.76, 16)}
        >
          <div className={styles.resultsHeader}>
            <div className={styles.resultsTitleGroup}>
              <span className={styles.resultsOverline}>Boss Challenge</span>
              <h2 className={styles.resultsTitle}>{trialName}</h2>
              <span className={styles.resultsMeta}>
                Module {String(mission?.worldOrderIndex || 1).padStart(2, '0')} ·{' '}
                {worldName}
              </span>
            </div>

            <div className={styles.moduleStatus}>
              <span className={styles.modulePercent}>
                {moduleProgress.percent}%
              </span>
              <span className={styles.moduleLabel}>
                <Check size={11} strokeWidth={3} aria-hidden="true" />
                Module complete
              </span>
            </div>
          </div>

          <div className={styles.statStrip}>
            <div className={styles.stat}>
              <span className={styles.statLabel}>Stages</span>
              <strong className={styles.statValue}>
                {totalStages > 0 ? `${totalStages} / ${totalStages}` : 'Complete'}
              </strong>
              <span className={styles.statHint}>
                {totalStages > 0 ? 'stages completed' : 'validation passed'}
              </span>
            </div>
            <div className={styles.stat}>
              <span className={styles.statLabel}>XP Earned</span>
              <strong className={`${styles.statValue} ${styles.statGold}`}>
                +{xpEarned} XP
              </strong>
              <span className={styles.statHint}>
                {alreadyCompleted ? 'already claimed' : 'boss reward'}
              </span>
            </div>
            <div className={styles.stat}>
              <span className={styles.statLabel}>Module</span>
              <strong className={styles.statValue}>
                {moduleProgress.completed} / {moduleProgress.total}
              </strong>
              <span className={styles.statHint}>activities complete</span>
            </div>
          </div>

          {achievements.length > 0 && (
            <div className={styles.achievements}>
              <span className={styles.achievementsLabel}>Achievements earned</span>
              <ul className={styles.chips}>
                {achievements.slice(0, 3).map((achievement) => {
                  const Icon = achievement.icon;
                  return (
                    <li key={achievement.id} className={styles.chip}>
                      <Icon size={13} aria-hidden="true" />
                      <span>{achievement.label}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </motion.section>

        {!nextMission && (
          <motion.div className={styles.pathComplete} {...reveal(0.88, 10)}>
            <span className={styles.pathCompleteIcon} aria-hidden="true">
              <Crown size={17} />
            </span>
            <div className={styles.pathCompleteText}>
              <strong>Linux Mastery Path complete</strong>
              <span>Every module and final assessment is cleared.</span>
            </div>
          </motion.div>
        )}

        <motion.div className={styles.actions} {...reveal(0.94, 10)}>
          {nextMission ? (
            <>
              <RippleButton
                type="button"
                className={`${styles.btn} ${styles.primaryBtn}`}
                onClick={() => navigate(`/missions/${nextMission.id}`)}
              >
                <span>Continue to Next World</span>
                <ArrowRight size={17} aria-hidden="true" />
              </RippleButton>
              <RippleButton
                type="button"
                className={`${styles.btn} ${styles.secondaryBtn}`}
                onClick={() => navigate('/dashboard')}
              >
                <Route size={16} aria-hidden="true" />
                <span>View Learning Path</span>
              </RippleButton>
            </>
          ) : (
            <RippleButton
              type="button"
              className={`${styles.btn} ${styles.primaryBtn}`}
              onClick={() => navigate('/dashboard')}
            >
              <span>Return to Learning Path</span>
              <ArrowRight size={17} aria-hidden="true" />
            </RippleButton>
          )}
        </motion.div>

        <span className={styles.srOnly} aria-live="polite">
          {`Boss defeated. ${trialName}. ${xpEarned} XP earned. Module ${moduleProgress.percent} percent complete.`}
        </span>
      </div>
    </motion.div>
  );

  if (typeof document === 'undefined') return overlay;
  return createPortal(overlay, document.body);
}

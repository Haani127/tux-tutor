// Icons: lucide-react only — do not mix libraries
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  Play,
  Clock,
  Flame,
  Trophy,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import Button from '../../../components/ui/Button';
import Badge from '../../../components/ui/Badge';
import Card from '../../../components/ui/Card';
import { useUserProgress } from '../../../context/userProgressStore';
import styles from './TodaysMission.module.css';

/**
 * Calculates remaining time until midnight local reset.
 */
function getTimeUntilMidnight() {
  const now = new Date();
  const midnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    0,
    0
  );
  const diff = Math.max(0, midnight - now);
  const hours = String(Math.floor(diff / (1000 * 60 * 60))).padStart(2, '0');
  const minutes = String(Math.floor((diff / (1000 * 60)) % 60)).padStart(2, '0');
  const seconds = String(Math.floor((diff / 1000) % 60)).padStart(2, '0');
  return `${hours}:${minutes}:${seconds}`;
}

/**
 * Difficulty helper based on xpReward:
 * <50 = Easy, 50-80 = Medium, >80 = Hard
 */
function getDifficultyInfo(xpReward) {
  const xp = Number(xpReward) || 0;
  if (xp < 50) return { label: 'Easy', tone: 'success' };
  if (xp <= 80) return { label: 'Medium', tone: 'warning' };
  return { label: 'Hard', tone: 'accent' };
}

/**
 * TodaysMission — LeetCode-style "Command of the Day" with live countdown timer,
 * difficulty badge, streak bonus chip, negative margin bleed, and completed state.
 *
 * @param {{
 *   mission: {
 *     id: number,
 *     title: string,
 *     description?: string,
 *     moduleTag?: string,
 *     worldName?: string,
 *     xpReward: number,
 *   }|null,
 *   streak?: number,
 *   isCompleted?: boolean,
 *   nextMission?: { id: number, title: string }|null,
 * }} props
 */
export default function TodaysMission({
  mission,
  streak = 0,
  isCompleted: isCompletedProp,
}) {
  const navigate = useNavigate();
  const progress = useUserProgress();
  const [countdown, setCountdown] = useState(getTimeUntilMidnight);

  // Live countdown timer ticking every second until midnight reset
  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown(getTimeUntilMidnight());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Determine completed state
  const isCompleted =
    mission?.completed !== undefined
      ? Boolean(mission.completed)
      : isCompletedProp !== undefined
      ? Boolean(isCompletedProp)
      : mission?.id && progress?.completedIds
      ? progress.completedIds.has(Number(mission.id))
      : false;

  // Mastered everything state
  if (!mission) {
    return (
      <Card as="section" padding="md" className={styles.block} aria-label="Command of the Day">
        <div className={styles.headerRow}>
          <div className={styles.overline}>
            <Calendar size={13} strokeWidth={2.2} aria-hidden="true" />
            <span>Command of the Day</span>
          </div>
          <div className={styles.timerBadge} title="Time until next daily reset">
            <Clock size={11} strokeWidth={2} aria-hidden="true" />
            <span className={styles.timerText}>{countdown}</span>
          </div>
        </div>

        <div className={styles.masteredBox}>
          <div className={styles.trophyIconWrap}>
            <Trophy size={24} strokeWidth={2} aria-hidden="true" />
          </div>
          <h3 className={styles.masteredTitle}>You've mastered everything!</h3>
          <p className={styles.masteredDesc}>
            All available missions are completed. Outstanding job! Check back
            tomorrow or when new worlds unlock.
          </p>
        </div>
      </Card>
    );
  }

  const diffInfo = getDifficultyInfo(mission.xpReward);
  const moduleLabel = mission.moduleTag || mission.worldName || 'COMMAND';

  return (
    <Card
      as="section"
      padding="md"
      className={`${styles.block} ${isCompleted ? styles.blockCompleted : ''}`}
      aria-label="Command of the Day"
    >
      {/* ── Header: Title & Live Countdown Timer ── */}
      <div className={styles.headerRow}>
        <div className={styles.overline}>
          <Calendar size={13} strokeWidth={2.2} aria-hidden="true" />
          <span>Command of the Day</span>
        </div>
        <div
          className={styles.timerBadge}
          title="Time until daily reset at midnight"
          aria-label={`Time until reset: ${countdown}`}
        >
          <Clock size={11} strokeWidth={2} aria-hidden="true" />
          <span className={styles.timerText}>{countdown}</span>
        </div>
      </div>

      {/* ── Metadata Tags: Module, Difficulty, Done Status ── */}
      <div className={styles.metaRow}>
        <Badge tone="neutral" className={styles.moduleTag}>{moduleLabel}</Badge>
        <Badge tone={diffInfo.tone}>{diffInfo.label}</Badge>
        {isCompleted && (
          <Badge tone="success" icon={CheckCircle2}>Done</Badge>
        )}
      </div>

      {/* ── Main Content: Completed State vs Incomplete State ── */}
      {isCompleted ? (
        <div className={styles.completedContent}>
          <div className={styles.completedHeader}>
            <CheckCircle2
              size={20}
              className={styles.completedCheckIcon}
              aria-hidden="true"
            />
            <h3 className={styles.completedTitle}>
              You completed today's command!
            </h3>
          </div>
          <p className={styles.completedMissionTitle}>{mission.title}</p>
        </div>
      ) : (
        <>
          <h3 className={styles.title}>{mission.title}</h3>
          {mission.description && (
            <p className={styles.description}>{mission.description}</p>
          )}
        </>
      )}

      {/* ── XP Reward & Streak Bonus Chip ── */}
      <div className={styles.rewardRow}>
        <span
          className={styles.xp}
          aria-label={
            isCompleted
              ? `+${mission.xpReward} XP earned`
              : `+${mission.xpReward} XP reward`
          }
        >
          +{mission.xpReward} XP {isCompleted ? 'earned' : ''}
        </span>
        {streak > 0 && (
          <Badge
            tone="accent"
            icon={Flame}
            title={
              isCompleted
                ? 'Streak bonus earned!'
                : "Complete today's daily mission to maintain and level up your streak!"
            }
          >
            +10 XP Streak
          </Badge>
        )}
      </div>

      {/* ── Action Button: Incomplete vs Completed State ── */}
      <div className={styles.actionsRow}>
        {isCompleted ? (
          <div className={styles.completedActions}>
            <Button
              variant="secondary"
              className={styles.viewMissionButton}
              aria-label={`View mission: ${mission.title}`}
              onClick={() => navigate(`/missions/${mission.id}`)}
            >
              <span>View mission</span>
              <ArrowRight size={13} strokeWidth={2.2} aria-hidden="true" />
            </Button>
            <span className={styles.comeBackText}>Come back tomorrow</span>
          </div>
        ) : (
          <Button
            variant="primary"
            className={styles.startButton}
            aria-label={`Start mission: ${mission.title}`}
            onClick={() => navigate(`/missions/${mission.id}`)}
          >
            <Play size={13} strokeWidth={2.2} aria-hidden="true" />
            <span>Start mission</span>
          </Button>
        )}
      </div>
    </Card>
  );
}

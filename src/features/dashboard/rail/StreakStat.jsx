// Icons: lucide-react only — do not mix libraries
import { Flame, Snowflake } from 'lucide-react';
import TuxModel from '../../../components/TuxModel';
import CountUp from '../../../components/reactbits/CountUp';
import { useUserProgress } from '../../../context/userProgressStore';
import styles from './StreakStat.module.css';

/**
 * StreakStat — shows current streak with an animated 3D Tux and the banked
 * streak-freeze count. Reads from the global UserProgressContext unless an
 * explicit streak prop override is passed.
 *
 * @param {{ current: number, best: number, activeToday: boolean, freezes?: number }} [streak]
 */
export default function StreakStat({ streak }) {
  const progress = useUserProgress();
  const resolvedStreak = streak ?? progress?.streak;
  const { current = 0, best = 0, activeToday = false, freezes = 0 } = resolvedStreak ?? {};

  return (
    <section className={styles.section} aria-label="Daily streak">
      <div className={styles.overline}>
        <span className={styles.flameGlow} aria-hidden="true">
          <Flame size={13} strokeWidth={2} className={styles.flameIcon} />
        </span>
        <span>Streak</span>
      </div>
      <div className={styles.row}>
        <div className={styles.numeral}>
          <span className={styles.count} aria-label={`${current} day streak`}>
            <CountUp to={current} />
          </span>
          <span className={styles.unit}>days</span>
        </div>
        <div className={styles.tuxSlot} aria-hidden="true">
          <TuxModel size={60} animate interactive={activeToday} />
        </div>
      </div>
      <p className={styles.best}>Best: {best} days</p>
      {freezes > 0 && (
        <p className={styles.freezeCount}>
          <Snowflake size={12} strokeWidth={2} className={styles.freezeIcon} aria-hidden="true" />
          {freezes} streak freeze {freezes === 1 ? '' : 's'} banked
        </p>
      )}
      {!activeToday && (
        <p className={styles.nudge}>
          {freezes > 0
            ? 'A streak freeze is banked — your run will survive one missed day.'
            : 'Complete a mission today to keep your streak alive.'}
        </p>
      )}
    </section>
  );
}

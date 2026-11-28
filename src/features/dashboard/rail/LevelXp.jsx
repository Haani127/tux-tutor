// Icons: lucide-react only — do not mix libraries
import { Zap } from 'lucide-react';
import ProgressBar from '../../../components/ui/ProgressBar';
import CountUp from '../../../components/reactbits/CountUp';
import { useUserProgress } from '../../../context/userProgressStore';
import { levelLabel } from '../../../utils/levels';
import { XP_PER_LEVEL } from '../../../utils/progressState';
import styles from './LevelXp.module.css';

/**
 * LevelXp — shows level number, rank title, and XP progress bar.
 * Reads from the global UserProgressContext unless an explicit user prop override is passed.
 *
 * @param {{ level: number, xp: number, xpToNext: number }} [user]
 */
export default function LevelXp({ user }) {
  const progress = useUserProgress();
  const resolvedUser = user ?? progress?.user;
  const { level = 1, xp = 0, xpToNext = XP_PER_LEVEL } = resolvedUser ?? {};
  const label = levelLabel(level);
  // Progress within the current level span (levels are always XP_PER_LEVEL wide).
  const withinLevelXp = Math.max(0, Number(xp) || 0) % XP_PER_LEVEL;

  return (
    <section className={styles.section} aria-label="Level and experience">
      <div className={styles.overline}>
        <Zap size={13} strokeWidth={2} aria-hidden="true" />
        <span>Level &amp; XP</span>
      </div>
      <div className={styles.levelRow}>
        <span className={styles.levelNum} aria-label={label}>{label}</span>
      </div>
      <ProgressBar
        value={withinLevelXp}
        max={XP_PER_LEVEL}
        label={`${withinLevelXp} of ${XP_PER_LEVEL} XP toward next level`}
        size="md"
      />
      <div className={styles.xpNumbers}>
        <span className={styles.xpCurrent}>
          <CountUp to={xp} separator="," /> XP
        </span>
        <span className={styles.xpNext}>
          / {xpToNext.toLocaleString()} to next
        </span>
      </div>
    </section>
  );
}

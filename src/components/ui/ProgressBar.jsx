import styles from './ProgressBar.module.css';

/**
 * ProgressBar — rounded track with an animated fill.
 *
 * @param {number} [value]
 * @param {number} [max]
 * @param {string} [label] — accessible label
 * @param {'sm'|'md'|'lg'} [size='md']
 * @param {'gold'|'accent'|'success'} [tone='gold']
 */
export default function ProgressBar({
  value = 0,
  max = 100,
  label = 'Progress',
  size = 'md',
  tone = 'gold',
  className = '',
}) {
  const safeMax = max > 0 ? max : 100;
  const pct = Math.max(0, Math.min((value / safeMax) * 100, 100));

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={max}
      className={`${styles.track} ${styles[size]} ${className}`}
    >
      <div
        className={`${styles.fill} ${styles[tone]}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

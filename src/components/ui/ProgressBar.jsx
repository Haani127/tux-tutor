import styles from './ProgressBar.module.css';

/**
 * ProgressBar — rounded track with an animated fill.
 *
 * @param {number} [value]
 * @param {number} [max]
 * @param {string} [label] — accessible label
 * @param {'sm'|'md'|'lg'} [size='md']
 * @param {'gold'|'accent'|'success'} [tone='gold']
 * @param {boolean} [indeterminate=false] — animated sweep for unknown duration
 */
export default function ProgressBar({
  value = 0,
  max = 100,
  label = 'Progress',
  size = 'md',
  tone = 'gold',
  indeterminate = false,
  className = '',
}) {
  const safeMax = max > 0 ? max : 100;
  const pct = Math.max(0, Math.min((value / safeMax) * 100, 100));

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={indeterminate ? undefined : value}
      aria-valuemin={indeterminate ? undefined : 0}
      aria-valuemax={indeterminate ? undefined : max}
      aria-busy={indeterminate || undefined}
      className={`${styles.track} ${styles[size]} ${className}`}
    >
      {indeterminate ? (
        <div className={`${styles.fill} ${styles[tone]} ${styles.indeterminate}`} />
      ) : (
        <div
          className={`${styles.fill} ${styles[tone]}`}
          style={{ width: `${pct}%` }}
        />
      )}
    </div>
  );
}

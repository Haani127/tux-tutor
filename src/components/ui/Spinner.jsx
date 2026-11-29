import styles from './Spinner.module.css';

const SIZES = { xs: 14, sm: 16, md: 20, lg: 32, xl: 48 };
const SEGMENTS = 12;

/**
 * Spinner — one Apple-inspired activity indicator for the whole application.
 * Twelve radial segments rotate smoothly with a subtle opacity gradient.
 *
 * @param {'xs'|'sm'|'md'|'lg'|'xl'|number} [size='md']
 * @param {boolean} [inherit] — use the parent's text color (e.g. on a filled button)
 * @param {string} [label] — accessible status label; otherwise decorative
 */
export default function Spinner({
  size = 'md',
  inherit = false,
  label,
  className = '',
  style,
}) {
  const px = typeof size === 'number' ? size : (SIZES[size] ?? SIZES.md);

  return (
    <span
      className={`${styles.spinner} ${inherit ? styles.inherit : ''} ${className}`.trim()}
      style={{ '--spinner-size': `${px}px`, ...style }}
      role={label ? 'status' : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
    >
      {Array.from({ length: SEGMENTS }, (_, index) => (
        <span
          key={index}
          className={styles.segment}
          style={{ '--index': index, '--angle': `${index * (360 / SEGMENTS)}deg` }}
        />
      ))}
    </span>
  );
}

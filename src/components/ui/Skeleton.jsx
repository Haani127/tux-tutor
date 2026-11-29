import styles from './Skeleton.module.css';

/**
 * Skeleton — shimmering placeholder block.
 *
 * @param {string|number} [width='100%']
 * @param {string|number} [height=16]
 * @param {string|number} [radius]
 * @param {boolean} [circle]
 */
export default function Skeleton({
  width = '100%',
  height = 16,
  radius,
  circle = false,
  className = '',
  style,
}) {
  return (
    <span
      aria-hidden="true"
      className={`${styles.skeleton} ${circle ? styles.circle : ''} ${className}`}
      style={{
        width,
        height,
        borderRadius: circle ? '50%' : radius,
        ...style,
      }}
    />
  );
}

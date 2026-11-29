import styles from './Skeleton.module.css';

/**
 * Skeleton — official COSS UI skeleton primitive (`data-slot="skeleton"`,
 * animated pulse), adapted to TUX TUTOR CSS Modules and the existing
 * width/height/radius API used across the application.
 *
 * @param {string|number} [width='100%']
 * @param {string|number} [height=16]
 * @param {string|number} [radius]
 * @param {boolean} [circle]
 */
export function Skeleton({
  width = '100%',
  height = 16,
  radius,
  circle = false,
  className = '',
  style,
  ...rest
}) {
  return (
    <span
      aria-hidden="true"
      data-slot="skeleton"
      className={`${styles.skeleton} ${circle ? styles.circle : ''} ${className}`}
      style={{
        width,
        height,
        borderRadius: circle ? '50%' : radius,
        ...style,
      }}
      {...rest}
    />
  );
}

export default Skeleton;

import styles from './Avatar.module.css';

function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Avatar — image with an initials fallback.
 *
 * @param {string} [name]
 * @param {string} [src]
 * @param {number} [size=40]
 */
export default function Avatar({ name = '', src, size = 40, className = '', ...rest }) {
  const style = {
    width: size,
    height: size,
    fontSize: Math.max(11, Math.round(size * 0.36)),
  };

  return (
    <span
      className={`${styles.avatar} ${className}`}
      style={style}
      aria-hidden={!name ? 'true' : undefined}
      {...rest}
    >
      {src ? (
        <img src={src} alt={name} className={styles.image} />
      ) : (
        <span className={styles.initials}>{getInitials(name)}</span>
      )}
    </span>
  );
}

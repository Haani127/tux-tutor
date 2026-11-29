import styles from './Switch.module.css';

/**
 * Switch — iOS-style toggle built on a real checkbox for native semantics.
 *
 * @param {boolean} checked
 * @param {(event: React.ChangeEvent<HTMLInputElement>) => void} onChange
 * @param {string} label — accessible label
 * @param {string} [id]
 * @param {boolean} [disabled]
 */
export default function Switch({
  checked = false,
  onChange,
  label,
  id,
  disabled = false,
  className = '',
  ...rest
}) {
  return (
    <label
      className={`${styles.switch} ${checked ? styles.on : ''} ${className}`}
      data-disabled={disabled || undefined}
    >
      <input
        id={id}
        className={styles.input}
        type="checkbox"
        role="switch"
        aria-label={label}
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        {...rest}
      />
      <span className={styles.track} aria-hidden="true">
        <span className={styles.thumb} />
      </span>
    </label>
  );
}

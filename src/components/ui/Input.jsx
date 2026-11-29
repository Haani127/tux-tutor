import { useId } from 'react';
import styles from './Input.module.css';

/**
 * Input — labelled Apple-style text field with hint / error messaging.
 *
 * @param {string} [label]
 * @param {string} [hint]
 * @param {string} [error] — renders the field invalid and announces the message
 * @param {React.ReactNode} [trailing] — control rendered inside the right edge of the field
 */
export default function Input({
  label,
  hint,
  error,
  id,
  className = '',
  containerClassName = '',
  trailing,
  ...rest
}) {
  const autoId = useId();
  const inputId = id || autoId;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;

  const control = (
    <input
      id={inputId}
      className={`${styles.input} ${trailing ? styles.hasTrailing : ''} ${error ? styles.invalid : ''} ${className}`}
      aria-invalid={error ? 'true' : undefined}
      aria-describedby={error ? errorId : hint ? hintId : undefined}
      {...rest}
    />
  );

  return (
    <div className={`${styles.field} ${containerClassName}`}>
      {label && (
        <label htmlFor={inputId} className={styles.label}>
          {label}
        </label>
      )}
      {trailing ? (
        <div className={styles.inputWrap}>
          {control}
          <span className={styles.trailing}>{trailing}</span>
        </div>
      ) : control}
      {error ? (
        <p id={errorId} className={styles.error} role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

import styles from './Badge.module.css';

/**
 * Badge / Pill — small rounded status chip.
 *
 * @param {'neutral'|'accent'|'gold'|'blue'|'success'|'warning'|'outline'} [tone='neutral']
 * @param {React.ComponentType} [icon] — lucide icon
 */
export default function Badge({
  tone = 'neutral',
  icon: Icon,
  className = '',
  children,
  ...rest
}) {
  return (
    <span className={`${styles.badge} ${styles[tone]} ${className}`} {...rest}>
      {Icon && <Icon size={12} strokeWidth={2.25} aria-hidden="true" />}
      {children}
    </span>
  );
}

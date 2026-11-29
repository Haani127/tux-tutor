import RippleButton from './RippleButton';
import { X } from 'lucide-react';
import styles from './Toast.module.css';

/**
 * Toast — presentational notification card. The parent owns timing/position.
 *
 * @param {'success'|'error'|'info'} [tone='success']
 * @param {React.ComponentType} [icon] — lucide icon
 */
export default function Toast({
  tone = 'success',
  icon: Icon,
  title,
  children,
  onDismiss,
  className = '',
}) {
  return (
    <div
      className={`${styles.toast} ${styles[tone]} ${className}`}
      role={tone === 'error' ? 'alert' : 'status'}
      aria-live={tone === 'error' ? 'assertive' : 'polite'}
    >
      {Icon && (
        <span className={styles.icon} aria-hidden="true">
          <Icon size={18} strokeWidth={2.25} />
        </span>
      )}
      <div className={styles.content}>
        {title && <p className={styles.title}>{title}</p>}
        {children && <p className={styles.message}>{children}</p>}
      </div>
      {onDismiss && (
        <RippleButton
          type="button"
          className={styles.dismiss}
          onClick={onDismiss}
          aria-label="Dismiss notification"
        >
          <X size={14} aria-hidden="true" />
        </RippleButton>
      )}
    </div>
  );
}

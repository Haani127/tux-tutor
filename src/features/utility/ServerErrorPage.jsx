import RippleButton from '../../components/ui/RippleButton';
import { useNavigate } from 'react-router-dom';
import { RefreshCw, Home, LifeBuoy } from 'lucide-react';
import AppShell from '../../components/layout/AppShell';
import { useAuth } from '../../context/AuthContext';
import TuxMood from '../../components/TuxMood';
import styles from './StatusPage.module.css';

/**
 * 500 — unexpected application error. Used both as a route (/error) and
 * as the render of the app-level ErrorBoundary, which passes the caught
 * error and a retry callback.
 *
 * @param {object}   [props]
 * @param {Error}    [props.error]   — caught error (ErrorBoundary mode)
 * @param {Function} [props.onRetry] — resets the ErrorBoundary; route mode reloads
 */
export default function ServerErrorPage({ error, onRetry } = {}) {
  const navigate = useNavigate();
  const { currentUser, onSignOut } = useAuth();

  const handleRetry = () => {
    if (onRetry) {
      onRetry();
    } else {
      window.location.reload();
    }
  };

  const content = (
    <div className={styles.statusCard}>
      <div className={styles.statusState} role="alert">
        <div className={styles.statusCanvas}>
          <TuxMood mood="panicked" size={180} />
        </div>
        <span className={styles.statusOverline}>
          <LifeBuoy size={13} aria-hidden="true" />
          Kernel panic — something broke
        </span>
        <p className={styles.statusCode} aria-hidden="true">500</p>
        <h1 className={styles.statusTitle}>Something crashed on our side.</h1>
        <p className={styles.statusMessage}>
          A background process hit a fault and dumped core. Your learning progress is
          safe — nothing you did caused this. Try again in a moment.
        </p>
        <div className={styles.statusActions}>
          <RippleButton
            type="button"
            className={styles.primaryAction}
            onClick={handleRetry}
          >
            <RefreshCw size={15} aria-hidden="true" />
            {onRetry ? 'Try again' : 'Reload the page'}
          </RippleButton>
          <RippleButton
            type="button"
            className={styles.secondaryAction}
            onClick={() => navigate(currentUser ? '/dashboard' : '/')}
          >
            <Home size={15} aria-hidden="true" />
            {currentUser ? 'Back to dashboard' : 'Back to home'}
          </RippleButton>
        </div>
        {error && (
          <p className={styles.statusHint}>
            <code>{String(error?.message || error).slice(0, 140)}</code>
          </p>
        )}
      </div>
    </div>
  );

  if (!currentUser) return content;
  return (
    <AppShell currentUser={currentUser} onSignOut={onSignOut}>
      {content}
    </AppShell>
  );
}

import RippleButton from '../../components/ui/RippleButton';
import { useNavigate } from 'react-router-dom';
import { Home, LogIn, TerminalSquare, Compass } from 'lucide-react';
import AppShell from '../../components/layout/AppShell';
import { useAuth } from '../../context/AuthContext';
import TuxMood from '../../components/TuxMood';
import styles from './StatusPage.module.css';

/**
 * 404 — smart catch-all for any unknown path.
 * - Signed in: rendered inside the dashboard shell (sidebar visible) with a
 *   "Back to Dashboard" CTA.
 * - Signed out: plain standalone page with a "Go to Login" CTA, no sidebar.
 * Replaces the old silent redirect-to-dashboard catch-all so bad links are
 * never swallowed.
 */
export default function NotFoundPage() {
  const navigate = useNavigate();
  const { currentUser, onSignOut } = useAuth();

  const content = (
    <div className={styles.statusCard}>
      <div className={styles.statusState} role="alert">
        <div className={styles.statusCanvas}>
          <TuxMood mood="confused" size={180} />
        </div>
        <span className={styles.statusOverline}>
          <Compass size={13} aria-hidden="true" />
          Page not found
        </span>
        <p className={styles.statusCode} aria-hidden="true">404</p>
        <h1 className={styles.statusTitle}>This directory doesn&rsquo;t exist.</h1>
        <p className={styles.statusMessage}>
          Even <code>ls</code> comes up empty here. The page you&rsquo;re looking for was
          moved, renamed, or never existed — like a file piped straight to{' '}
          <code>/dev/null</code>.
        </p>
        <div className={styles.statusActions}>
          {currentUser ? (
            <RippleButton
              type="button"
              className={styles.primaryAction}
              onClick={() => navigate('/dashboard')}
            >
              <Home size={15} aria-hidden="true" />
              Back to Dashboard
            </RippleButton>
          ) : (
            <RippleButton
              type="button"
              className={styles.primaryAction}
              onClick={() => navigate('/login', { replace: true })}
            >
              <LogIn size={15} aria-hidden="true" />
              Go to Login
            </RippleButton>
          )}
          {currentUser && (
            <RippleButton
              type="button"
              className={styles.secondaryAction}
              onClick={() => navigate('/missions/1')}
            >
              <TerminalSquare size={15} aria-hidden="true" />
              Start a mission
            </RippleButton>
          )}
        </div>
        <p className={styles.statusHint}>
          Requested path: <code>{window.location.pathname}</code>
        </p>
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

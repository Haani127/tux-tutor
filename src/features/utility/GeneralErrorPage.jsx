import RippleButton from '../../components/ui/RippleButton';
import { useNavigate } from 'react-router-dom';
import { TriangleAlert, Home, TerminalSquare } from 'lucide-react';
import AppShell from '../../components/layout/AppShell';
import { useAuth } from '../../context/AuthContext';
import TuxMood from '../../components/TuxMood';
import styles from './StatusPage.module.css';

/**
 * General error — something went wrong that isn't a crisp 4xx/5xx.
 * Tux is sad and sorry: drooping head, frown, flipper on his chest.
 * Reachable at /general-error and reusable as a generic failure element.
 */
export default function GeneralErrorPage() {
  const navigate = useNavigate();
  const { currentUser, onSignOut } = useAuth();

  const content = (
    <div className={styles.statusCard}>
      <div className={styles.statusState} role="alert">
        <div className={styles.statusCanvas}>
          <TuxMood mood="sad" size={180} />
        </div>
        <span className={styles.statusOverline}>
          <TriangleAlert size={13} aria-hidden="true" />
          Unexpected fault
        </span>
        <p className={styles.statusCode} aria-hidden="true">ERR</p>
        <h1 className={styles.statusTitle}>Something went wrong.</h1>
        <p className={styles.statusMessage}>
          Tux is sorry — an unexpected fault interrupted this page. It wasn&rsquo;t
          anything you did. Your progress is safe; try heading back and picking
          up where you left off.
        </p>
        <div className={styles.statusActions}>
          <RippleButton
            type="button"
            className={styles.primaryAction}
            onClick={() => navigate(currentUser ? '/dashboard' : '/')}
          >
            <Home size={15} aria-hidden="true" />
            {currentUser ? 'Back to dashboard' : 'Back to home'}
          </RippleButton>
          <RippleButton
            type="button"
            className={styles.secondaryAction}
            onClick={() => navigate('/missions/1')}
          >
            <TerminalSquare size={15} aria-hidden="true" />
            Start a mission
          </RippleButton>
        </div>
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

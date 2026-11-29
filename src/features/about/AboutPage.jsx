import RippleButton from '../../components/ui/RippleButton';
import { useNavigate } from 'react-router-dom';
import { Heart, Home, TerminalSquare } from 'lucide-react';
import AppShell from '../../components/layout/AppShell';
import { useAuth } from '../../context/AuthContext';
import TuxMood from '../../components/TuxMood';
import styles from '../utility/StatusPage.module.css';

/**
 * About — who we are. Tux stands tall and happy, big smile, one flipper
 * waving at the viewer. Reachable at /about, signed in or out.
 */
export default function AboutPage() {
  const navigate = useNavigate();
  const { currentUser, onSignOut } = useAuth();

  const content = (
    <div className={styles.statusCard}>
      <div className={styles.statusState}>
        <div className={styles.statusCanvas}>
          <TuxMood mood="happy" size={190} />
        </div>
        <span className={styles.statusOverline}>
          <Heart size={13} aria-hidden="true" />
          About us
        </span>
        <h1 className={styles.statusTitle}>Hi, we&rsquo;re Tux Tutor.</h1>
        <p className={styles.statusMessage}>
          We teach Linux the way you actually learn it — by doing. One mission
          at a time, you&rsquo;ll go from your first <code>ls</code> to commanding
          a real shell, guided by Tux: your patient, slightly smug penguin
          companion. No walls of theory, no gatekeeping — just small wins that
          stack up into real skill.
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

import RippleButton from '../../components/ui/RippleButton';
import { useNavigate } from 'react-router-dom';
import { ShieldOff, Home, LogIn } from 'lucide-react';
import AppShell from '../../components/layout/AppShell';
import { useAuth } from '../../context/AuthContext';
import TuxMood from '../../components/TuxMood';
import { clearStoredAuth } from '../../utils/auth';
import styles from './StatusPage.module.css';

/**
 * 403 / 401 — combined access-denied page.
 * - statusCode={403} ("Forbidden"): signed in but not allowed here — like a
 *   root-owned file with mode 0600. Reachable at /access-denied and usable
 *   as the rejection element for future role-based route guards.
 * - statusCode={401} ("Unauthorized"): no valid session for this page.
 *   Reachable at /unauthorized.
 *
 * Smart shell: the dashboard sidebar shows only when the visitor is signed
 * in; signed-out visitors get the plain standalone page with a login CTA.
 */

const DENIED_COPY = {
  403: {
    mood: 'stern',
    overline: 'Permission denied',
    title: 'You don\u2019t have access to this area.',
    message: (
      <>
        Your session doesn&rsquo;t grant permission for this page — think of it as a
        file owned by root with <code>0600</code>. If you believe this is a mistake,
        sign in with the correct account or head back to safety.
      </>
    ),
  },
  401: {
    mood: 'sad',
    overline: 'Sign-in required',
    title: 'You\u2019re not signed in.',
    message: (
      <>
        This page needs an authenticated session — like running <code>sudo</code>{' '}
        without your password. Sign in to continue where you left off.
      </>
    ),
  },
};

export default function AccessDeniedPage({ statusCode = 403 }) {
  const navigate = useNavigate();
  const { currentUser, onSignOut } = useAuth();
  const copy = DENIED_COPY[statusCode] ?? DENIED_COPY[403];

  const content = (
    <div className={styles.statusCard}>
      <div className={styles.statusState} role="alert">
        <div className={styles.statusCanvas}>
          <TuxMood mood={copy.mood} size={180} />
        </div>
        <span className={styles.statusOverline}>
          <ShieldOff size={13} aria-hidden="true" />
          {copy.overline}
        </span>
        <p className={styles.statusCode} aria-hidden="true">{statusCode}</p>
        <h1 className={styles.statusTitle}>{copy.title}</h1>
        <p className={styles.statusMessage}>{copy.message}</p>
        <div className={styles.statusActions}>
          {currentUser ? (
            <>
              <RippleButton
                type="button"
                className={styles.primaryAction}
                onClick={() => navigate('/dashboard')}
              >
                <Home size={15} aria-hidden="true" />
                Back to Dashboard
              </RippleButton>
              <RippleButton
                type="button"
                className={styles.secondaryAction}
                onClick={() => {
                  onSignOut();
                  navigate('/login', { replace: true });
                }}
              >
                <LogIn size={15} aria-hidden="true" />
                Switch account
              </RippleButton>
            </>
          ) : (
            <RippleButton
              type="button"
              className={styles.primaryAction}
              onClick={() => {
                clearStoredAuth();
                navigate('/login', { replace: true });
              }}
            >
              <LogIn size={15} aria-hidden="true" />
              Go to Login
            </RippleButton>
          )}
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

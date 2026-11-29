import RippleButton from '../../components/ui/RippleButton';
import { useNavigate } from 'react-router-dom';
import { FolderOpen, Home, TerminalSquare } from 'lucide-react';
import AppShell from '../../components/layout/AppShell';
import { useAuth } from '../../context/AuthContext';
import EmptyState from '../../components/EmptyState';
import styles from './StatusPage.module.css';

/**
 * Empty state — nothing to show here yet. Tux sits bored, chin on his
 * flipper, tapping his foot next to a ticking clock. Reachable at
 * /empty-state; the same visual block is available anywhere via the
 * reusable <EmptyState /> component (src/components/EmptyState.jsx).
 */
export default function EmptyStatePage() {
  const navigate = useNavigate();
  const { currentUser, onSignOut } = useAuth();

  const content = (
    <div className={styles.statusCard}>
      <div className={styles.statusState}>
        <EmptyState
          titleAs="h1"
          overline="Nothing here yet"
          icon={FolderOpen}
          code="0"
          title="This directory is empty."
          description="No files, no output, no entries — just Tux and a ticking clock. Once there’s something to show, it will appear here. In the meantime, there’s plenty to explore."
          action={
            <RippleButton
              type="button"
              className={styles.primaryAction}
              onClick={() => navigate(currentUser ? '/dashboard' : '/')}
            >
              <Home size={15} aria-hidden="true" />
              {currentUser ? 'Back to Dashboard' : 'Back to home'}
            </RippleButton>
          }
          secondaryAction={
            currentUser ? (
              <RippleButton
                type="button"
                className={styles.secondaryAction}
                onClick={() => navigate('/missions/1')}
              >
                <TerminalSquare size={15} aria-hidden="true" />
                Start a mission
              </RippleButton>
            ) : null
          }
          size={180}
        />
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

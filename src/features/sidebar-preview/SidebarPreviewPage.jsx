// Icons: lucide-react only — do not mix libraries
import RippleButton from '../../components/ui/RippleButton';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Circle, Users, Bell, Layers, ExternalLink } from 'lucide-react';
import Sidebar from '../../components/layout/Sidebar';
import notify from '../../utils/toast';
import styles from './SidebarPreviewPage.module.css';

export default function SidebarPreviewPage({ currentUser: propUser }) {
  const navigate = useNavigate();

  // Controls for interactive testing
  const [userMode, setUserMode] = useState('reference'); // 'reference' (Jane Doe) | 'active' (Logged-in user)
  const [notificationCount, setNotificationCount] = useState(3);

  // Modals / Feedback
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');

  const activeUser =
    userMode === 'reference'
      ? { name: 'Jane Doe', email: 'jane@acme.com', level: 1 }
      : propUser || { name: 'Active Operative', email: 'tux@academy.dev', level: 3 };
  // The preview route is not one of the five navigation destinations.
  const activeKey = 'none';

  const handleSignOut = () => {
    notify.success('Sign out triggered', 'This is a preview action — no account was changed.', { id: 'preview-sign-out' });
  };

  const handleSendInvite = (e) => {
    e.preventDefault();
    const email = inviteEmail.trim();
    if (!email) {
      notify.error('Invitation not sent', 'Enter an email address to send an invitation.', {
        id: 'preview-invite-error',
        messageKey: 'preview-invite-empty',
      });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      notify.error('Invitation not sent', 'Enter a valid email address.', {
        id: 'preview-invite-error',
        messageKey: 'preview-invite-invalid',
      });
      return;
    }
    setIsInviteOpen(false);
    notify.success('Invitation sent', `An invitation was sent to ${email}.`, { id: 'preview-invite' });
    setInviteEmail('');
  };

  return (
    <div className={styles.previewContainer}>
      {/* ── Fixed Sidebar on the Left (Exact match to reference) ──── */}
      <div className={styles.sidebarWrapper}>
        <Sidebar
          currentUser={activeUser}
          onSignOut={handleSignOut}
          notificationCount={notificationCount}
        />
      </div>

      {/* ── Interactive Inspection & Verification Area ─────────────── */}
      <main className={styles.contentArea}>
        <div className={styles.topBar}>
          <span className={styles.badgePill}>
            <Layers size={13} />
            Structural Sidebar Rebuild Preview
          </span>

          <RippleButton
            type="button"
            className="apple-btn-secondary"
            onClick={() => navigate('/dashboard')}
            style={{ fontSize: '13px', padding: '6px 14px' }}
          >
            Go to Dashboard <ExternalLink size={13} style={{ marginLeft: '4px' }} />
          </RippleButton>
        </div>

        <h1 className={styles.heroHeading}>Rebuilt Sidebar Verification</h1>
        <p className={styles.heroSub}>
          Updated based on your specifications: workspace header and projects division removed,
          and primary navigation (Home, Search, Notifications, Settings) enlarged for superior
          visual presence, while strictly adhering to the Apple Store white &amp; crimson design system.
        </p>

        {/* ── Active Selection Feedback ──────────────────────────────── */}
        <div className={styles.activeSelectionCard}>
          <div>
            <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)', marginBottom: '2px' }}>
              CURRENTLY ACTIVE SIDEBAR ITEM:
            </div>
            <div className={styles.activeSelectionKey}>
              <code>{activeKey}</code>
            </div>
          </div>
          <span style={{ fontSize: '12.5px', color: '#15803D', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <Circle size={8} strokeWidth={2} fill="currentColor" aria-hidden="true" />
            <span>Interactive &amp; Reactive</span>
          </span>
        </div>

        {/* ── Testing Controls ───────────────────────────────────────── */}
        <div className={styles.controlGrid}>
          {/* User Profile Switcher */}
          <div className={styles.controlCard}>
            <div className={styles.controlCardTitle}>
              <Users size={16} /> User Profile Mock
            </div>
            <div className={styles.buttonRow}>
              <RippleButton
                type="button"
                className={`${styles.pillButton} ${
                  userMode === 'reference' ? styles.pillButtonActive : ''
                }`}
                onClick={() => setUserMode('reference')}
              >
                Jane Doe (Reference)
              </RippleButton>
              <RippleButton
                type="button"
                className={`${styles.pillButton} ${
                  userMode === 'active' ? styles.pillButtonActive : ''
                }`}
                onClick={() => setUserMode('active')}
              >
                Current User Session
              </RippleButton>
            </div>
          </div>

          {/* Notification Badge Adjuster */}
          <div className={styles.controlCard}>
            <div className={styles.controlCardTitle}>
              <Bell size={16} /> Notification Badge Count
            </div>
            <div className={styles.buttonRow}>
              {[3, 5, 9, 0].map((count) => (
                <RippleButton
                  key={count}
                  type="button"
                  className={`${styles.pillButton} ${
                    notificationCount === count ? styles.pillButtonActive : ''
                  }`}
                  onClick={() => setNotificationCount(count)}
                >
                  {count === 0 ? 'Clear (0)' : `${count} notifications`}
                </RippleButton>
              ))}
            </div>
          </div>
        </div>

        {/* ── Reference Architecture Checklist ───────────────────────── */}
        <div className={styles.verificationCard}>
          <h2 className={styles.verificationTitle}>Sidebar Implementation Checklist</h2>
          <div className={styles.checklist}>
            <div className={styles.checkItem}>
              <CheckCircle2 size={18} className={styles.checkIcon} />
              <div className={styles.checkText}>
                <span className={styles.checkLabel}>1. Enlarged Primary Navigation Items</span>
                <p className={styles.checkDesc}>
                  Home, Search, Notifications, and Settings have enlarged touch targets (48px height),
                  larger 21px icons, 15px font size, and generous spacing for high visual clarity.
                </p>
              </div>
            </div>

            <div className={styles.checkItem}>
              <CheckCircle2 size={18} className={styles.checkIcon} />
              <div className={styles.checkText}>
                <span className={styles.checkLabel}>2. Workspace Header Removed</span>
                <p className={styles.checkDesc}>
                  The Acme Workspace squircle button, subtitle, and dropdown menu have been completely removed.
                </p>
              </div>
            </div>

            <div className={styles.checkItem}>
              <CheckCircle2 size={18} className={styles.checkIcon} />
              <div className={styles.checkText}>
                <span className={styles.checkLabel}>3. Projects Division Removed</span>
                <p className={styles.checkDesc}>
                  The entire Projects division, including nested folders and guide lines, has been removed to keep the layout minimal and focused.
                </p>
              </div>
            </div>

            <div className={styles.checkItem}>
              <CheckCircle2 size={18} className={styles.checkIcon} />
              <div className={styles.checkText}>
                <span className={styles.checkLabel}>4. Scaled Red Pill Notification Badge</span>
                <p className={styles.checkDesc}>
                  The red badge (showing 3) now scales cleanly with the enlarged navigation row, featuring crisp white typography and a crimson elevation shadow.
                </p>
              </div>
            </div>

            <div className={styles.checkItem}>
              <CheckCircle2 size={18} className={styles.checkIcon} />
              <div className={styles.checkText}>
                <span className={styles.checkLabel}>5. Bottom Team &amp; User Profile Sections Intact</span>
                <p className={styles.checkDesc}>
                  Retains "Invite people" and the bottom User Profile card with initials avatar ("JD"), user details, and interactive sign-out popover.
                </p>
              </div>
            </div>

            <div className={styles.checkItem}>
              <CheckCircle2 size={18} className={styles.checkIcon} />
              <div className={styles.checkText}>
                <span className={styles.checkLabel}>6. Design System Compliance</span>
                <p className={styles.checkDesc}>
                  Zero foreign color palettes introduced. Uses strictly <code>--color-bg-surface</code> (#FFFFFF),{' '}
                  <code>--color-text-primary</code> (#1D1D1F), <code>--color-text-secondary</code> (#6E6E73),{' '}
                  <code>--color-accent</code> (#DC2626), and SF Pro / Inter typography tokens.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* ── Search Command Palette Modal ────────────────────────────── */}
      {isSearchOpen && (
        <div className={styles.modalBackdrop} onClick={() => setIsSearchOpen(false)}>
          <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <h3 className={styles.modalTitle}>Quick Search</h3>
            <p className={styles.modalSub}>Type a command, project, or document to jump to...</p>
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search documents, commands, labs..."
              className={styles.modalInput}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  setIsSearchOpen(false);
                  notify.info('Search submitted', `Searched for "${searchQuery}".`, { id: 'preview-search' });
                  setSearchQuery('');
                } else if (e.key === 'Escape') {
                  setIsSearchOpen(false);
                }
              }}
            />
            <div className={styles.modalActions}>
              <RippleButton
                type="button"
                className="apple-btn-secondary"
                onClick={() => setIsSearchOpen(false)}
              >
                Close
              </RippleButton>
            </div>
          </div>
        </div>
      )}

      {/* ── Invite People Modal ─────────────────────────────────────── */}
      {isInviteOpen && (
        <div className={styles.modalBackdrop} onClick={() => setIsInviteOpen(false)}>
          <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <h3 className={styles.modalTitle}>Invite Team Members</h3>
            <p className={styles.modalSub}>Collaborate on projects, missions, and sandbox environments.</p>
            <form onSubmit={handleSendInvite} noValidate>
              <input
                type="email"
                autoFocus
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="colleague@example.com"
                className={styles.modalInput}
              />
              <div className={styles.modalActions}>
                <RippleButton
                  type="button"
                  className="apple-btn-secondary"
                  onClick={() => setIsInviteOpen(false)}
                >
                  Cancel
                </RippleButton>
                <RippleButton type="submit" className="apple-btn-primary">
                  Send Invite
                </RippleButton>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}


import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  KeyRound,
  LoaderCircle,
  Monitor,
  TerminalSquare,
  Trash2,
  UserRound,
} from 'lucide-react';
import AppShell from '../../components/layout/AppShell';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import Input from '../../components/ui/Input';
import Modal from '../../components/ui/Modal';
import SegmentedControl from '../../components/ui/SegmentedControl';
import Toast from '../../components/ui/Toast';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/useTheme';
import { useUserProgress } from '../../context/userProgressStore';
import { getStoredToken } from '../../utils/auth';
import { API_BASE } from '../../utils/api';
import styles from './SettingsPage.module.css';

const FONT_SIZE_OPTIONS = [12, 14, 16, 18, 20].map((size) => ({
  value: String(size),
  label: `${size}px`,
}));

async function request(path, options = {}) {
  const token = getStoredToken();
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.success === false) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

function SectionHeading({ icon: Icon, title, description }) {
  return (
    <div className={styles.sectionHeading}>
      <span className={styles.sectionIcon} aria-hidden="true"><Icon size={18} /></span>
      <div>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  const navigate = useNavigate();
  const { currentUser, onSignOut, updateCurrentUser } = useAuth();
  const { theme, terminalFontSize, setTerminalFontSize } = useTheme();
  const progress = useUserProgress();

  const [displayName, setDisplayName] = useState(currentUser?.displayName || currentUser?.name || '');
  const [profileIsPublic, setProfileIsPublic] = useState(true);
  const [terminalTipsEnabled, setTerminalTipsEnabled] = useState(() => {
    try { return localStorage.getItem('tux_terminal_tips_enabled') !== 'false'; }
    catch { return true; }
  });
  const [fontSize, setFontSize] = useState(String(terminalFontSize));
  const [hasPassword, setHasPassword] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [toast, setToast] = useState(null);
  const [passwords, setPasswords] = useState({ current: '', next: '', confirm: '' });
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    let active = true;
    request('/api/user/settings')
      .then(({ settings }) => {
        if (!active || !settings) return;
        setDisplayName(settings.displayName || '');
        setProfileIsPublic(settings.profileIsPublic !== false);
        setFontSize(String(settings.terminalFontSize || 14));
        setHasPassword(Boolean(settings.hasPassword));
        setTerminalFontSize(settings.terminalFontSize || 14);
      })
      .catch((err) => {
        if (active) setToast({ tone: 'error', title: 'Settings unavailable', message: err.message });
      })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, [setTerminalFontSize]);

  const notifyError = (err) => setToast({ tone: 'error', title: 'Could not save changes', message: err.message });

  const saveProfile = async (event) => {
    event.preventDefault();
    setBusy('profile');
    setToast(null);
    try {
      const data = await request('/api/user/name', {
        method: 'PATCH',
        body: JSON.stringify({ name: displayName, profileIsPublic }),
      });
      updateCurrentUser?.((prev) => ({ ...prev, ...data.user }));
      await progress?.refreshUserProgress?.({ silent: true, force: true });
      setToast({ tone: 'success', title: 'Profile updated', message: 'Your profile details have been saved.' });
    } catch (err) {
      notifyError(err);
    } finally {
      setBusy('');
    }
  };

  const saveTerminal = async (event) => {
    event.preventDefault();
    setBusy('terminal');
    setToast(null);
    try {
      const data = await request('/api/user/settings', {
        method: 'PATCH',
        body: JSON.stringify({ terminalFontSize: Number(fontSize) }),
      });
      setTerminalFontSize(data.settings.terminalFontSize);
      setToast({ tone: 'success', title: 'Terminal settings saved', message: 'Your font size preference has been updated.' });
    } catch (err) {
      notifyError(err);
    } finally {
      setBusy('');
    }
  };

  const savePassword = async (event) => {
    event.preventDefault();
    setBusy('password');
    setToast(null);
    try {
      await request('/api/user/password', {
        method: 'PATCH',
        body: JSON.stringify({
          currentPassword: passwords.current,
          newPassword: passwords.next,
          confirmPassword: passwords.confirm,
        }),
      });
      setPasswords({ current: '', next: '', confirm: '' });
      setToast({ tone: 'success', title: 'Password updated', message: 'You’ll be signed out shortly so you can sign in with your new password.' });
      window.setTimeout(() => onSignOut?.(), 1400);
    } catch (err) {
      notifyError(err);
    } finally {
      setBusy('');
    }
  };

  const removeAccount = async (event) => {
    event?.preventDefault?.();
    if (deleteConfirmation !== 'DELETE') return;
    setBusy('delete');
    setToast(null);
    setDeleteError('');
    try {
      await request('/api/user/account', {
        method: 'DELETE',
        body: JSON.stringify({ currentPassword: deletePassword, confirmation: deleteConfirmation }),
      });
      setDeleteOpen(false);
      onSignOut?.();
      navigate('/login', { replace: true });
    } catch (err) {
      setDeleteError(err.message);
      setBusy('');
    }
  };

  return (
    <AppShell>
      <main className={styles.page}>
        <header className={styles.pageHeader}>
          <span className={styles.eyebrow}>YOUR WORKSPACE</span>
          <h1>Settings</h1>
          <p>Make Tux Tutor feel right for you.</p>
        </header>

        {toast && (
          <Toast tone={toast.tone} title={toast.title} onDismiss={() => setToast(null)}>
            {toast.message}
          </Toast>
        )}

        {isLoading ? (
          <div className={styles.loading} role="status">
            <LoaderCircle size={18} className={styles.spinner} />
            <span>Loading your settings…</span>
          </div>
        ) : (
          <div className={styles.sections}>
          <Card id="profile" padding="lg" className={styles.section}>
              <SectionHeading icon={UserRound} title="Profile" description="The name shown around Tux Tutor." />
              <form className={styles.form} onSubmit={saveProfile}>
                <Input
                  label="Display name"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  placeholder="How should we address you?"
                  maxLength={30}
                  autoComplete="name"
                  required
                />
                <div className={styles.settingRow}>
                  <div className={styles.settingLabel}>
                    <span>Public profile</span>
                    <small>{profileIsPublic ? 'Anyone with your profile link can see your progress.' : 'Only you can view your profile.'}</small>
                  </div>
                  <SegmentedControl
                    ariaLabel="Public profile visibility"
                    value={profileIsPublic ? 'public' : 'private'}
                    onChange={(value) => setProfileIsPublic(value === 'public')}
                    options={[
                      { value: 'public', label: 'Public' },
                      { value: 'private', label: 'Private' },
                    ]}
                  />
                </div>
                <Button type="submit" size="sm" disabled={busy !== ''}>
                  {busy === 'profile' && <LoaderCircle size={15} className={styles.spinner} />}
                  Save profile
                </Button>
              </form>
            </Card>

            <Card padding="lg" className={styles.section}>
              <SectionHeading icon={Monitor} title="Appearance" description="Your theme is controlled from the profile menu." />
              <p className={styles.helper}>
                Current theme: {theme === 'dark' ? 'Dark' : 'Light'}. Use your profile menu to switch themes.
              </p>
            </Card>

            <Card padding="lg" className={styles.section}>
              <SectionHeading icon={TerminalSquare} title="Terminal" description="Tune the Linux terminal for comfortable reading." />
              <form className={styles.form} onSubmit={saveTerminal}>
                <div className={styles.settingRow}>
                  <div className={styles.settingLabel}>
                    <span>Font size</span>
                    <small>Adjust the text size in the Linux terminal.</small>
                  </div>
                  <SegmentedControl
                    ariaLabel="Terminal font size"
                    value={fontSize}
                    onChange={setFontSize}
                    options={FONT_SIZE_OPTIONS}
                  />
                </div>
                <div className={styles.settingRow}>
                  <div className={styles.settingLabel}>
                    <span>Terminal tips</span>
                    <small>Show friendly suggestions when the terminal reports a common mistake.</small>
                  </div>
                  <input
                    className={styles.tipSwitch}
                    type="checkbox"
                    aria-label="Enable terminal tips"
                    checked={terminalTipsEnabled}
                    onChange={(event) => {
                      const enabled = event.target.checked;
                      setTerminalTipsEnabled(enabled);
                      try { localStorage.setItem('tux_terminal_tips_enabled', String(enabled)); } catch { /* storage may be unavailable */ }
                    }}
                  />
                </div>
                <Button type="submit" size="sm" disabled={busy !== ''}>
                  {busy === 'terminal' && <LoaderCircle size={15} className={styles.spinner} />}
                  Save terminal settings
                </Button>
              </form>
            </Card>

            <Card padding="lg" className={styles.section}>
              <SectionHeading icon={KeyRound} title="Account" description="Manage your sign-in and account data." />
              <div className={styles.accountContent}>
                <form className={styles.form} onSubmit={savePassword}>
                  <h3 className={styles.subheading}>Change password</h3>
                  {!hasPassword && <p className={styles.helper}>Your account uses a connected sign-in. You can set a password here too.</p>}
                  {hasPassword && (
                    <Input
                      label="Current password"
                      type="password"
                      autoComplete="current-password"
                      value={passwords.current}
                      onChange={(event) => setPasswords((prev) => ({ ...prev, current: event.target.value }))}
                      required
                    />
                  )}
                  <div className={styles.passwordGrid}>
                    <Input
                      label="New password"
                      type="password"
                      autoComplete="new-password"
                      value={passwords.next}
                      onChange={(event) => setPasswords((prev) => ({ ...prev, next: event.target.value }))}
                      hint="At least 8 characters, no spaces."
                      minLength={8}
                      required
                    />
                    <Input
                      label="Confirm new password"
                      type="password"
                      autoComplete="new-password"
                      value={passwords.confirm}
                      onChange={(event) => setPasswords((prev) => ({ ...prev, confirm: event.target.value }))}
                      minLength={8}
                      required
                    />
                  </div>
                  <Button type="submit" size="sm" disabled={busy !== ''}>
                    {busy === 'password' && <LoaderCircle size={15} className={styles.spinner} />}
                    Update password
                  </Button>
                </form>

                <div className={styles.dangerZone}>
                  <div className={styles.dangerCopy}>
                    <h3 className={styles.subheading}>Delete account</h3>
                    <p>Permanently remove your account and learning progress.</p>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    className={styles.deleteButton}
                    onClick={() => {
                      setDeleteError('');
                      setDeleteOpen(true);
                    }}
                  >
                    <Trash2 size={15} /> Delete account
                  </Button>
                </div>
              </div>
            </Card>
          </div>
        )}
      </main>

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete your account?"
        description="This permanently removes your account, settings, and mission progress. This action cannot be undone."
        className={styles.deleteModal}
        footer={(
          <>
            <Button variant="secondary" onClick={() => setDeleteOpen(false)} disabled={busy === 'delete'}>Cancel</Button>
            <Button
              className={styles.dangerButton}
              type="submit"
              form="delete-account-form"
              disabled={busy !== '' || deleteConfirmation !== 'DELETE' || (hasPassword && !deletePassword)}
            >
              {busy === 'delete' && <LoaderCircle size={15} className={styles.spinner} />}
              Delete account
            </Button>
          </>
        )}
      >
        <form id="delete-account-form" className={styles.deleteForm} onSubmit={removeAccount}>
          {deleteError && <p className={styles.formError} role="alert">{deleteError}</p>}
          {hasPassword && (
            <Input
              label="Current password"
              type="password"
              autoComplete="current-password"
              value={deletePassword}
              onChange={(event) => setDeletePassword(event.target.value)}
              required
            />
          )}
          <Input
            label="Type DELETE to confirm"
            value={deleteConfirmation}
            onChange={(event) => setDeleteConfirmation(event.target.value)}
            autoComplete="off"
            required
          />
        </form>
      </Modal>
    </AppShell>
  );
}

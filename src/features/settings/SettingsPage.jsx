import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  KeyRound,
  Monitor,
  TerminalSquare,
  Trash2,
  UserRound,
} from 'lucide-react';
import AppShell from '../../components/layout/AppShell';
import Button from '../../components/ui/Button';
import Spinner from '../../components/ui/Spinner';
import Card from '../../components/ui/Card';
import Input from '../../components/ui/Input';
import Modal from '../../components/ui/Modal';
import PasswordInput from '../../components/ui/PasswordInput';
import SegmentedControl from '../../components/ui/SegmentedControl';
import Switch from '../../components/ui/Switch';
import notify from '../../utils/toast';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/useTheme';
import { useUserProgress } from '../../context/userProgressStore';
import { apiFetch } from '../../utils/apiClient';
import { validateDisplayName } from '../../utils/user';
import styles from './SettingsPage.module.css';

const FONT_SIZE_OPTIONS = [12, 14, 16, 18, 20].map((size) => ({
  value: String(size),
  label: `${size}px`,
}));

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

/** Prefer the server's own validation message; fall back to the safe client message. */
function apiErrorMessage(err, fallback) {
  const backendMessage = err?.data?.error ?? err?.data?.message;
  if (typeof backendMessage === 'string' && backendMessage.trim()) return backendMessage;
  return err?.message || fallback;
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
  const [passwords, setPasswords] = useState({ current: '', next: '', confirm: '' });
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [deletePassword, setDeletePassword] = useState('');

  useEffect(() => {
    let active = true;
    apiFetch('/api/user/settings')
      .then(({ settings }) => {
        if (!active || !settings) return;
        setDisplayName(settings.displayName || '');
        setProfileIsPublic(settings.profileIsPublic !== false);
        setFontSize(String(settings.terminalFontSize || 14));
        setHasPassword(Boolean(settings.hasPassword));
        setTerminalFontSize(settings.terminalFontSize || 14);
      })
      .catch((err) => {
        // 401 → the shared API client has already sent the user to sign-in.
        if (active && err?.status !== 401) {
          notify.error('Settings unavailable', apiErrorMessage(err, 'Please try again.'), { id: 'settings-load-error' });
        }
      })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, [setTerminalFontSize]);

  const notifyError = (err) => {
    if (err?.status === 401) return;
    notify.error('Could not save changes', apiErrorMessage(err, 'Please try again.'), { id: 'settings-save-error' });
  };

  const saveProfile = async (event) => {
    event.preventDefault();

    // Client-side check mirrors the server rules; the API still validates.
    const nameCheck = validateDisplayName(displayName);
    if (!nameCheck.valid) {
      notify.error('Check your display name', nameCheck.error, {
        id: 'profile-validation-error',
        messageKey: `profile-validation-${nameCheck.error}`,
      });
      return;
    }

    setBusy('profile');
    try {
      const data = await apiFetch('/api/user/name', {
        method: 'PATCH',
        body: JSON.stringify({ name: nameCheck.value, profileIsPublic }),
      });
      updateCurrentUser?.((prev) => ({ ...prev, ...data.user }));
      await progress?.refreshUserProgress?.({ silent: true, force: true });
      notify.success('Profile updated', 'Your profile details have been saved.', { id: 'profile-updated' });
    } catch (err) {
      notifyError(err);
    } finally {
      setBusy('');
    }
  };

  const saveTerminal = async (event) => {
    event.preventDefault();
    setBusy('terminal');
    try {
      const data = await apiFetch('/api/user/settings', {
        method: 'PATCH',
        body: JSON.stringify({ terminalFontSize: Number(fontSize) }),
      });
      setTerminalFontSize(data.settings.terminalFontSize);
      notify.success('Terminal settings saved', 'Your font size preference has been updated.', { id: 'terminal-settings-saved' });
    } catch (err) {
      notifyError(err);
    } finally {
      setBusy('');
    }
  };

  const passwordValidationError = (description) =>
    notify.error('Check your password', description, {
      id: 'password-validation-error',
      messageKey: `password-validation-${description}`,
    });

  const savePassword = async (event) => {
    event.preventDefault();

    // Validate before the request so the browser never shows a native tooltip
    // and each problem gets a specific Halo Toast. The API still validates too.
    if (hasPassword && !passwords.current) {
      passwordValidationError('Enter your current password.');
      return;
    }
    if (!passwords.next) {
      passwordValidationError('Enter a new password.');
      return;
    }
    if (passwords.next.length < 8) {
      passwordValidationError('Your new password must be at least 8 characters long.');
      return;
    }
    if (/\s/.test(passwords.next)) {
      passwordValidationError('Your new password cannot contain spaces.');
      return;
    }
    if (!passwords.confirm) {
      passwordValidationError('Confirm your new password.');
      return;
    }
    if (passwords.next !== passwords.confirm) {
      passwordValidationError('Your new password and confirmation do not match.');
      return;
    }
    if (hasPassword && passwords.next === passwords.current) {
      passwordValidationError('Your new password must be different from your current password.');
      return;
    }

    notify.dismiss('password-validation-error');
    setBusy('password');
    try {
      await apiFetch('/api/user/password', {
        method: 'PATCH',
        body: JSON.stringify({
          currentPassword: passwords.current,
          newPassword: passwords.next,
          confirmPassword: passwords.confirm,
        }),
      });
      setPasswords({ current: '', next: '', confirm: '' });
      notify.success('Password updated', 'You’ll be signed out shortly so you can sign in with your new password.', { id: 'password-updated' });
      window.setTimeout(() => onSignOut?.(), 1400);
    } catch (err) {
      if (err?.status === 401) return;
      // Surface the backend's own validation message verbatim when available.
      const message = apiErrorMessage(err, 'Failed to update password. Please try again.');
      notify.error('Password not updated', message, {
        id: 'password-update-error',
        messageKey: `password-error-${message}`,
      });
    } finally {
      setBusy('');
    }
  };

  const removeAccount = async (event) => {
    event?.preventDefault?.();
    if (deleteConfirmation !== 'DELETE') {
      notify.error('Confirmation required', 'Type DELETE exactly to confirm account deletion.', {
        id: 'delete-validation-error',
        messageKey: 'delete-confirmation-error',
      });
      return;
    }
    if (hasPassword && !deletePassword) {
      notify.error('Current password required', 'Enter your current password to delete your account.', {
        id: 'delete-validation-error',
        messageKey: 'delete-password-error',
      });
      return;
    }

    notify.dismiss('delete-validation-error');
    setBusy('delete');
    try {
      await apiFetch('/api/user/account', {
        method: 'DELETE',
        body: JSON.stringify({ currentPassword: deletePassword, confirmation: deleteConfirmation }),
      });
      notify.success('Account deleted', 'Your Tux Tutor account and saved progress have been removed.', { id: 'account-deleted' });
      setDeleteOpen(false);
      onSignOut?.();
      navigate('/login', { replace: true });
    } catch (err) {
      if (err?.status === 401) return;
      const message = apiErrorMessage(err, 'Failed to delete account. Please try again.');
      notify.error('Account not deleted', message, {
        id: 'delete-error',
        messageKey: `delete-error-${message}`,
      });
    } finally {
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

        {isLoading ? (
          <div className={styles.loading} role="status">
            <Spinner size="sm" />
            <span>Loading your settings…</span>
          </div>
        ) : (
          <div className={styles.sections}>
          <Card id="profile" padding="lg" className={styles.section}>
              <SectionHeading icon={UserRound} title="Profile" description="The name shown around Tux Tutor." />
              <form className={styles.form} onSubmit={saveProfile} noValidate>
                <Input
                  label="Display name"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  placeholder="How should we address you?"
                  maxLength={30}
                  autoComplete="name"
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
                  {busy === 'profile' && <Spinner size="sm" inherit />}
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
                  <Switch
                    label="Enable terminal tips"
                    checked={terminalTipsEnabled}
                    onChange={(event) => {
                      const enabled = event.target.checked;
                      setTerminalTipsEnabled(enabled);
                      try { localStorage.setItem('tux_terminal_tips_enabled', String(enabled)); } catch { /* storage may be unavailable */ }
                    }}
                  />
                </div>
                <Button type="submit" size="sm" disabled={busy !== ''}>
                  {busy === 'terminal' && <Spinner size="sm" inherit />}
                  Save terminal settings
                </Button>
              </form>
            </Card>

            <Card padding="lg" className={styles.section}>
              <SectionHeading icon={KeyRound} title="Account" description="Manage your sign-in and account data." />
              <div className={styles.accountContent}>
                <form className={styles.form} onSubmit={savePassword} noValidate>
                  <h3 className={styles.subheading}>Change password</h3>
                  {!hasPassword && <p className={styles.helper}>Your account uses a connected sign-in. You can set a password here too.</p>}
                  {hasPassword && (
                    <PasswordInput
                      label="Current password"
                      autoComplete="current-password"
                      value={passwords.current}
                      onChange={(event) => {
                        setPasswords((prev) => ({ ...prev, current: event.target.value }));
                      }}
                    />
                  )}
                  <div className={styles.passwordGrid}>
                    <PasswordInput
                      label="New password"
                      autoComplete="new-password"
                      value={passwords.next}
                      onChange={(event) => {
                        setPasswords((prev) => ({ ...prev, next: event.target.value }));
                      }}
                      hint="At least 8 characters, no spaces."
                    />
                    <PasswordInput
                      label="Confirm new password"
                      autoComplete="new-password"
                      value={passwords.confirm}
                      onChange={(event) => {
                        setPasswords((prev) => ({ ...prev, confirm: event.target.value }));
                      }}
                    />
                  </div>
                  <Button type="submit" size="sm" disabled={busy !== ''}>
                    {busy === 'password' && <Spinner size="sm" inherit />}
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
                    onClick={() => setDeleteOpen(true)}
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
              {busy === 'delete' && <Spinner size="sm" inherit />}
              Delete account
            </Button>
          </>
        )}
      >
        <form id="delete-account-form" className={styles.deleteForm} onSubmit={removeAccount} noValidate>
          {hasPassword && (
            <Input
              label="Current password"
              type="password"
              autoComplete="current-password"
              value={deletePassword}
              onChange={(event) => setDeletePassword(event.target.value)}
            />
          )}
          <Input
            label="Type DELETE to confirm"
            value={deleteConfirmation}
            onChange={(event) => setDeleteConfirmation(event.target.value)}
            autoComplete="off"
          />
        </form>
      </Modal>
    </AppShell>
  );
}

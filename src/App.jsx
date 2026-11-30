import { Suspense, lazy, useState, useEffect, useRef, useCallback } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet, useNavigate, useLocation } from 'react-router-dom';
import AppErrorBoundary from './components/AppErrorBoundary';
import { PolishedToaster } from './components/ui/halo-toast';
import notify from './utils/toast';
import ProtectedRoute from './components/routing/ProtectedRoute';
import PublicRoute from './components/routing/PublicRoute';
import { AuthContext } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { useTheme } from './context/useTheme';
import { UserProgressProvider } from './context/UserProgressContext';
import { getStoredToken, clearStoredAuth, isTokenExpired } from './utils/auth';
import { apiFetch, setUnauthorizedHandler } from './utils/apiClient';
import { startNetworkMonitor } from './utils/networkMonitor';
import { ErrorType } from './utils/networkErrors';
import { hasSavedName } from './utils/user';
import TuxLoader from './components/TuxLoader';
import RouteLoadingFallback from './components/RouteLoadingFallback';

const AuthPage = lazy(() => import('./components/auth/AuthPage'));
const NameSetupPage = lazy(() => import('./components/auth/NameSetupPage'));
const ResetPasswordPage = lazy(() => import('./components/auth/ResetPasswordPage'));
const DashboardPage = lazy(() => import('./features/dashboard/DashboardPage'));
const BadgesPage = lazy(() => import('./features/badges/BadgesPage'));
const SettingsPage = lazy(() => import('./features/settings/SettingsPage'));
const ProfilePage = lazy(() => import('./features/profile/ProfilePage'));
const PublicProfilePage = lazy(() => import('./features/profile/PublicProfilePage'));
const RankingPage = lazy(() => import('./features/ranking/RankingPage'));
const BossGalleryPage = lazy(() => import('./features/bosses/BossGalleryPage'));
const AnalyticsPage = lazy(() => import('./features/admin/AnalyticsPage'));
const SidebarPreviewPage = lazy(() => import('./features/sidebar-preview/SidebarPreviewPage'));
const MissionPage = lazy(() => import('./features/mission/MissionPage'));
const CommandReferencePage = lazy(() => import('./features/commands/CommandReferencePage'));
const NotFoundPage = lazy(() => import('./features/utility/NotFoundPage'));
const AccessDeniedPage = lazy(() => import('./features/utility/AccessDeniedPage'));
const ServerErrorPage = lazy(() => import('./features/utility/ServerErrorPage'));
const GeneralErrorPage = lazy(() => import('./features/utility/GeneralErrorPage'));
const EmptyStatePage = lazy(() => import('./features/utility/EmptyStatePage'));
const AboutPage = lazy(() => import('./features/about/AboutPage'));
const LandingPage = lazy(() => import('./pages/LandingPage'));

/**
 * Root Application Router with Authentication & Protected Learning Dashboard.
 *
 * Single unified route table (no more parallel signed-in/signed-out trees):
 * - AuthContext.Provider wraps everything, so ProtectedRoute / PublicRoute
 *   and the status pages always read the real auth state.
 * - PublicRoute bounces signed-in users away from /login and /register.
 * - ProtectedRoute bounces signed-out users to /login instead of letting
 *   protected paths fall through to the catch-all.
 * - The catch-all is a smart 404: plain + "Go to Login" when signed out,
 *   dashboard shell + "Back to Dashboard" when signed in.
 */
function AppContent() {
  const navigate = useNavigate();
  const location = useLocation();
  const { setTerminalFontSize } = useTheme();
  const [isInitializing, setIsInitializing] = useState(true);
  const [showLoader, setShowLoader] = useState(true);
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem('tux_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  // URL route parsing for password reset link — strictly active on /reset-password
  const [resetToken, setResetToken] = useState(() => {
    try {
      if (!window.location.pathname.includes('reset-password')) return '';
      const params = new URLSearchParams(window.location.search);
      return params.get('token') || '';
    } catch {
      return '';
    }
  });

  const [isResetRoute, setIsResetRoute] = useState(() => {
    try {
      return window.location.pathname.includes('reset-password');
    } catch {
      return false;
    }
  });

  const [authNotice, setAuthNotice] = useState('');
  const [prefilledEmail, setPrefilledEmail] = useState('');
  const [authSessionKey, setAuthSessionKey] = useState(0);
  const [needsNameOnboarding, setNeedsNameOnboarding] = useState(false);
  const hasLocalProgressMutationRef = useRef(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsInitializing(false);
    }, 600);
    return () => clearTimeout(timer);
  }, []);

  // Global offline / server-availability toasts (Halo Toast, one host only).
  useEffect(() => startNetworkMonitor(), []);

  // Housekeeping only: a JWT whose local `exp` is definitively in the past is
  // genuinely unusable. Network failures never reach this path.
  useEffect(() => {
    const token = getStoredToken();
    if (token && isTokenExpired(token)) {
      clearStoredAuth();
      setCurrentUser(null);
      setAuthNotice('Your session has expired. Please sign in again.');
    }
  }, []);

  // Single recovery path for expired/invalid sessions: clear the stored
  // session, tell the sign-in screen why, and leave the protected area.
  useEffect(() => {
    return setUnauthorizedHandler((classification) => {
      // Only fixed, friendly copy reaches the UI — never a backend message.
      setAuthNotice(
        classification?.message
          ?? (classification?.type === ErrorType.TOKEN_EXPIRED
            ? 'Your session has expired. Please sign in again.'
            : 'Something went wrong. Please try again.')
      );
      setPrefilledEmail('');
      setNeedsNameOnboarding(false);
      hasLocalProgressMutationRef.current = false;
      setCurrentUser(null);
      navigate('/login', { replace: true });
    });
  }, [navigate]);

  // Refresh user profile from /api/auth/me when a JWT exists so displayName stays synced
  useEffect(() => {
    const token = getStoredToken();
    if (!token) return undefined;

    const controller = new AbortController();
    apiFetch('/api/auth/me', { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted && data?.user) {
          setCurrentUser((prev) => {
            if (!prev || !hasLocalProgressMutationRef.current) {
              return data.user;
            }
            return {
              ...data.user,
              xp: prev.xp ?? data.user.xp,
              level: prev.level ?? data.user.level,
              streak: prev.streak ?? data.user.streak,
            };
          });
        }
      })
      .catch(() => {
        // 401s are handled by the shared unauthorized handler; other
        // network/abort errors just leave the cached profile in place.
      });

    return () => {
      controller.abort();
    };
  }, []);

  // Load account appearance preferences on sign-in so they apply throughout
  // the app, not only after the learner visits Settings.
  useEffect(() => {
    const token = getStoredToken();
    if (!currentUser || !token) return undefined;
    const controller = new AbortController();
    apiFetch('/api/user/settings', { signal: controller.signal, handleUnauthorized: false })
      .then((data) => {
        if (!controller.signal.aborted && data?.settings) {
          setTerminalFontSize(data.settings.terminalFontSize || 14);
        }
      })
      .catch(() => {
        // Stored browser preferences remain the fallback if the API is offline.
      });
    return () => controller.abort();
  }, [currentUser?.id, setTerminalFontSize]);

  useEffect(() => {
    try {
      if (currentUser) {
        localStorage.setItem('tux_user', JSON.stringify(currentUser));
      } else {
        localStorage.removeItem('tux_user');
        localStorage.removeItem('token');
      }
    } catch {
      // storage unavailable
    }
  }, [currentUser]);

  const handleAuthSuccess = (userData) => {
    hasLocalProgressMutationRef.current = false;
    setAuthSessionKey((k) => k + 1);
    setCurrentUser(userData);

    if (!hasSavedName(userData)) {
      setNeedsNameOnboarding(true);
      navigate('/onboarding/name', { replace: true });
    } else if (userData?.isNewGoogleUser) {
      const prefill = (
        userData.googleName ||
        userData.displayName ||
        userData.name ||
        ''
      ).trim();
      setNeedsNameOnboarding(true);
      navigate('/onboarding/name', {
        replace: true,
        state: { prefill },
      });
    } else {
      setNeedsNameOnboarding(false);
      navigate('/dashboard', { replace: true });
      notify.success('Signed in', 'Welcome back to Tux Tutor. Your learning path is ready.');
    }
  };

  const handleSignOut = () => {
    hasLocalProgressMutationRef.current = false;
    setNeedsNameOnboarding(false);
    clearStoredAuth();
    setAuthSessionKey((k) => k + 1);
    setCurrentUser(null);
    notify.info('Signed out', 'You have been signed out of Tux Tutor.');
    // Land on the sign-in screen after signing out
    navigate('/login', { replace: true });
  };

  const handleProgressMutated = useCallback(() => {
    hasLocalProgressMutationRef.current = true;
  }, []);

  const handleNavigateToLoginFromReset = (email = '', notice = '') => {
    setPrefilledEmail(email);
    setAuthNotice(notice);
    setIsResetRoute(false);
    setResetToken('');
    // Router-aware navigation — replaceState alone doesn't update the Routes location
    navigate('/login', { replace: true });
  };

  const userHasName = hasSavedName(currentUser);
  const hasPrefillState = Boolean(location.state?.prefill);
  const allowNameSetup = !userHasName || needsNameOnboarding || hasPrefillState;
  const shouldForceOnboarding = needsNameOnboarding;
  const isNameSetupRoute = location.pathname === '/onboarding/name' || shouldForceOnboarding;

  let content;
  if (isResetRoute) {
    // Password reset occupies the whole screen, outside the route table
    content = (
      <ResetPasswordPage
        token={resetToken}
        onNavigateToLogin={handleNavigateToLoginFromReset}
      />
    );
  } else {
    content = (
      <AuthContext.Provider
        value={{ currentUser, onSignOut: handleSignOut, updateCurrentUser: setCurrentUser }}
      >
        <Routes>
          {/* ── Public-only: signed-in users are bounced to the dashboard ── */}
          <Route element={<PublicRoute />}>
            <Route
              path="/login"
              element={
                <AuthPage
                  onAuthSuccess={handleAuthSuccess}
                  initialEmail={prefilledEmail}
                  initialNotice={authNotice}
                />
              }
            />
            <Route
              path="/register"
              element={
                <AuthPage
                  onAuthSuccess={handleAuthSuccess}
                  initialMode="signup"
                  initialEmail={prefilledEmail}
                  initialNotice={authNotice}
                />
              }
            />
          </Route>

          {/* ── Public for everyone: marketing & info pages ──────────────
                 Landing bounces signed-in users straight to the dashboard
                 via PublicRoute's <Navigate to="/dashboard" replace />. */}
          <Route
            path="/"
            element={
              <PublicRoute redirectTo="/dashboard">
                <LandingPage />
              </PublicRoute>
            }
          />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/u/:username" element={<PublicProfilePage />} />

          {/* ── Protected area: everything behind sign-in ────────────────
                 UserProgressProvider is scoped to this subtree; pages own
                 their AppShell (existing convention). */}
          <Route element={<ProtectedRoute />}>
            <Route
              element={
                <UserProgressProvider
                  key={authSessionKey}
                  currentUser={currentUser}
                  onSyncUser={setCurrentUser}
                  onProgressMutated={handleProgressMutated}
                  pauseInitialSync={isNameSetupRoute}
                >
                  <Outlet />
                </UserProgressProvider>
              }
            >
              {/* Name onboarding — protected but outside the app shell */}
              <Route
                path="/onboarding/name"
                element={
                  allowNameSetup ? (
                    <NameSetupPage onComplete={() => setNeedsNameOnboarding(false)} />
                  ) : (
                    <Navigate to="/dashboard" replace />
                  )
                }
              />

              {/* Learning area (inside the app shell via each page) */}
              <Route path="/dashboard" element={<DashboardPage />} />
              {/* "Learn" is the dashboard — Sidebar's primary nav item */}
              <Route path="/learn" element={<Navigate to="/dashboard" replace />} />
              <Route path="/missions/:id" element={<MissionPage />} />
              <Route path="/terminal" element={<Navigate to="/missions/1" replace />} />
              <Route path="/commands" element={<CommandReferencePage />} />

              {/* Badges collection — real page backed by UserProgressContext */}
              <Route path="/badges" element={<BadgesPage />} />

              {/* All-time leaderboard — ranked by XP on the backend */}
              <Route path="/ranking" element={<RankingPage />} />
              <Route path="/leaderboard" element={<RankingPage />} />

              <Route path="/bosses" element={<BossGalleryPage />} />
              <Route path="/admin/analytics" element={<AnalyticsPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/profile" element={<ProfilePage />} />

              {/* Dev / utility routes */}
              <Route path="/sidebar" element={<SidebarPreviewPage currentUser={currentUser} />} />
              <Route path="/error" element={<ServerErrorPage />} />
              <Route path="/general-error" element={<GeneralErrorPage />} />
              <Route path="/empty-state" element={<EmptyStatePage />} />
            </Route>
          </Route>

          {/* ── Status pages: smart shell — sidebar only when signed in ── */}
          <Route path="/access-denied" element={<AccessDeniedPage statusCode={403} />} />
          <Route path="/unauthorized" element={<AccessDeniedPage statusCode={401} />} />

          {/* ── Catch-all: smart 404 ──
                 Signed in → dashboard shell + "Back to Dashboard".
                 Signed out → plain page + "Go to Login", no sidebar. */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </AuthContext.Provider>
    );
  }

  return (
    <>
      <Suspense fallback={showLoader ? null : <RouteLoadingFallback pathname={location.pathname} />}>
        {content}
      </Suspense>
      {showLoader && (
        <TuxLoader
          isDone={!isInitializing}
          onExited={() => setShowLoader(false)}
        />
      )}
    </>
  );
}

/**
 * Root Application Router with Authentication & Protected Learning Dashboard.
 */
export default function App() {
  return (
    <ThemeProvider>
      <PolishedToaster />
      <BrowserRouter>
        <AppErrorBoundary>
          <AppContent />
        </AppErrorBoundary>
      </BrowserRouter>
    </ThemeProvider>
  );
}

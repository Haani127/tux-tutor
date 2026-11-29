import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

/**
 * ProtectedRoute — auth gate for the signed-in area (/dashboard, /learn,
 * /terminal, /badges, ...). Reads the existing AuthContext; it never owns
 * or mutates auth state itself.
 *
 * Recommended usage is the layout-route form, so every nested route is
 * covered by one guard:
 *
 *   <Route element={<ProtectedRoute />}>
 *     <Route path="/dashboard" element={<DashboardPage />} />
 *     ...
 *   </Route>
 *
 * Direct wrapping also works: <ProtectedRoute><DashboardPage /></ProtectedRoute>
 *
 * Unauthenticated visitors are redirected to /login (replace), and the
 * attempted path is passed via location.state.from so a future
 * "sign in and come back" flow can return the user where they started.
 *
 * @param {React.ReactNode} [children]   — optional explicit children (else <Outlet />)
 * @param {string}          [redirectTo] — navigation target when signed out
 */
export default function ProtectedRoute({ children, redirectTo = '/login' }) {
  const { currentUser } = useAuth();
  const location = useLocation();

  if (!currentUser) {
    return (
      <Navigate
        to={redirectTo}
        replace
        state={{ from: `${location.pathname}${location.search}${location.hash}` }}
      />
    );
  }

  return children ?? <Outlet />;
}

import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

/**
 * PublicRoute — gate for the auth screens (/login, /register). A user who
 * is already signed in has no business on these pages, so they are bounced
 * straight to the dashboard.
 *
 * Layout-route form (recommended):
 *
 *   <Route element={<PublicRoute />}>
 *     <Route path="/login" element={<AuthPage ... />} />
 *     <Route path="/register" element={<AuthPage ... />} />
 *   </Route>
 *
 * Direct wrapping also works: <PublicRoute><AuthPage /></PublicRoute>
 *
 * @param {React.ReactNode} [children]   — optional explicit children (else <Outlet />)
 * @param {string}          [redirectTo] — navigation target when signed in
 */
export default function PublicRoute({ children, redirectTo = '/dashboard' }) {
  const { currentUser } = useAuth();

  if (currentUser) {
    return <Navigate to={redirectTo} replace />;
  }

  return children ?? <Outlet />;
}

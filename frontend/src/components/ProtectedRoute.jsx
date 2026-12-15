import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

// Wraps routes that need a login, and a role if one is given.
// This only decides what to show. The real protection is authenticate / authorize in the API.
export default function ProtectedRoute({ role }) {
  const { user } = useAuth();
  const location = useLocation();

  // Remember the page, so login can come back to it.
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (role && user.role !== role) return <Navigate to="/stations" replace />;
  return <Outlet />;
}

import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export function getHomePathForRole(role) {
  if (role === 'shopkeeper') return '/shopkeeper';
  if (role === 'delivery') return '/delivery';
  return '/';
}

export default function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 text-center text-sm text-slate-500">
        Checking session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={getHomePathForRole(user.role)} replace />;
  }

  return children;
}

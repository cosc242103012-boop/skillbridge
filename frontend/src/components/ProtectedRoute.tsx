import { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { dashboardPath, Role, useAuth } from '../context/AuthContext';
import { Skeleton } from './Skeleton';

// Blocks a route unless the user is logged in with an allowed role. This is a UX guard only:
// the backend enforces the same rules on every API call.
export default function ProtectedRoute({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <div className="container-x space-y-4 pt-32"><Skeleton className="h-10 w-64" /><Skeleton className="h-48 w-full" /></div>;
  if (!user) return <Navigate to={roles.length === 1 && roles[0] === 'ADMIN' ? '/admin/login' : '/login'} state={{ from: loc.pathname }} replace />;
  if (!roles.includes(user.role)) return <Navigate to={dashboardPath(user.role)} replace />;
  return <>{children}</>;
}

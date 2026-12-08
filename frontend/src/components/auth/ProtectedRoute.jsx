import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Loader } from '../common';
import { useAuth } from '../../hooks/useAuth';
import { USER_ROLES } from '../../utils/constants';

/**
 * Role-based route guard.
 * Redirects guests to /login and wrong-role users to their own role dashboard.
 */
export default function ProtectedRoute({ children, allowedRoles }) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <Loader fullScreen label="Restoring your session..." />;
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const ownDashboard =
      user.role === USER_ROLES.FREELANCER ? '/freelancer/dashboard' : '/client/dashboard';
    return <Navigate to={ownDashboard} replace />;
  }

  return children;
}

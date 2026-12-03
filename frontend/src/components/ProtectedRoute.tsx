import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { AuthService } from '../services/authService';
import { UserRole } from '../types';
import { homePath } from '../services/permissions';

interface ProtectedRouteProps {
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const isAuth = AuthService.isAuthenticated();
  const location = useLocation();

  if (!isAuth) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <>{children}</>;
};

interface RoleProtectedRouteProps {
  children: React.ReactNode;
  allowedRole: UserRole | UserRole[];
}

export const RoleProtectedRoute: React.FC<RoleProtectedRouteProps> = ({
  children,
  allowedRole
}) => {
  const isAuth = AuthService.isAuthenticated();
  const user = AuthService.getCurrentUser();
  const location = useLocation();

  if (!isAuth || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Accounts created by the owner must replace their temporary password before using any portal.
  if (user.mustChangePassword) {
    return <Navigate to="/set-password" replace />;
  }

  const allowed = Array.isArray(allowedRole) ? allowedRole.includes(user.role) : user.role === allowedRole;

  if (!allowed) {
    // Send everyone to their own portal (customer /dashboard, technician /technician, owner & staff /admin).
    return <Navigate to={homePath(user)} replace />;
  }

  return <>{children}</>;
};

import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { LoadingSpinner } from '../ui';

export function ProtectedRoute() {
  const { user, loading, isSupabaseConfigured } = useAuth();

  if (loading) {
    return <LoadingSpinner label="Preparing your StudyPilot workspace..." fullPage />;
  }

  if (!isSupabaseConfigured || !user) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}

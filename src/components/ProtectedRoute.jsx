import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const ProtectedRoute = ({ children, requireCoach = false }) => {
  const { currentUser, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-500 italic font-mono text-xs">
        Authenticating Lakas Account...
      </div>
    );
  }

  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }

  const isAthlete = currentUser.role === 'client' || currentUser.role === 'athlete';

  // If user is an Athlete/Client, redirect them away from coach-only management views to their Athlete Portal
  if (isAthlete) {
    const allowedAthletePaths = ['/portal', '/client-portal', '/records', '/goals', '/analytics'];
    const isWorkoutPath = location.pathname.startsWith('/workout');

    if (location.pathname === '/' || requireCoach || (!allowedAthletePaths.includes(location.pathname) && !isWorkoutPath)) {
      return <Navigate to="/portal" replace />;
    }
  }

  return children;
};

export default ProtectedRoute;

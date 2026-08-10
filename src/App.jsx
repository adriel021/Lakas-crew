import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import ClientProfile from './pages/ClientProfile';
import Clients from './pages/Clients';
import ActiveWorkout from './pages/ActiveWorkout';
import Records from './pages/Records';
import Programs from './pages/Programs';
import Schedule from './pages/Schedule';
import Goals from './pages/Goals';
import Analytics from './pages/Analytics';
import ClientPortal from './pages/ClientPortal';
import ProtectedRoute from './components/ProtectedRoute';
import ErrorBoundary from './components/ErrorBoundary';

function App() {
  return (
    <ErrorBoundary>
      <Router>
        <Routes>
          {/* Public Route */}
          <Route path="/login" element={<Login />} />

          {/* Protected Routes */}
          <Route path="/" element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          } />
          <Route path="/clients" element={
            <ProtectedRoute requireCoach={true}>
              <Clients />
            </ProtectedRoute>
          } />
          <Route path="/programs" element={
            <ProtectedRoute requireCoach={true}>
              <Programs />
            </ProtectedRoute>
          } />
          <Route path="/schedule" element={
            <ProtectedRoute requireCoach={true}>
              <Schedule />
            </ProtectedRoute>
          } />
          <Route path="/goals" element={
            <ProtectedRoute>
              <Goals />
            </ProtectedRoute>
          } />
          <Route path="/records" element={
            <ProtectedRoute>
              <Records />
            </ProtectedRoute>
          } />
          <Route path="/analytics" element={
            <ProtectedRoute>
              <Analytics />
            </ProtectedRoute>
          } />
          <Route path="/client/:clientId" element={
            <ProtectedRoute requireCoach={true}>
              <ClientProfile />
            </ProtectedRoute>
          } />
          <Route path="/workout/:clientId" element={
            <ProtectedRoute>
              <ActiveWorkout />
            </ProtectedRoute>
          } />
          <Route path="/portal" element={
            <ProtectedRoute>
              <ClientPortal />
            </ProtectedRoute>
          } />
          <Route path="/client-portal" element={
            <ProtectedRoute>
              <ClientPortal />
            </ProtectedRoute>
          } />
        </Routes>
      </Router>
    </ErrorBoundary>
  )
}

export default App
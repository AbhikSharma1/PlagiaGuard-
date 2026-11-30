import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import ErrorBoundary from './components/ErrorBoundary';
import Login      from './pages/Login';
import Register   from './pages/Register';
import Dashboard  from './pages/Dashboard';
import Results    from './pages/Results';
import Compare    from './pages/Compare';
import Analytics  from './pages/Analytics';
import Admin      from './pages/Admin';
import Assignments from './pages/Assignments';
import AssignmentDetail from './pages/AssignmentDetail';

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <Toaster
            position="top-right"
            toastOptions={{
              style: { background: '#1e293b', color: '#f1f5f9', border: '1px solid #334155' },
            }}
          />
        <Routes>
          <Route path="/"           element={<Navigate to="/dashboard" replace />} />
          <Route path="/login"      element={<Login />} />
          <Route path="/register"   element={<Register />} />

          {/* Core pages — all roles */}
          <Route path="/dashboard"  element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="/results/:id" element={<ProtectedRoute><Results /></ProtectedRoute>} />
          <Route path="/compare"    element={<ProtectedRoute><Compare /></ProtectedRoute>} />

          {/* Assignments — teacher + student */}
          <Route path="/assignments"    element={<ProtectedRoute><Assignments /></ProtectedRoute>} />
          <Route path="/assignments/:id" element={<ProtectedRoute><AssignmentDetail /></ProtectedRoute>} />

          {/* Teacher/Admin analytics */}
          <Route path="/analytics"  element={<ProtectedRoute role="teacher"><Analytics /></ProtectedRoute>} />

          {/* Admin only */}
          <Route path="/admin"      element={<ProtectedRoute role="admin"><Admin /></ProtectedRoute>} />

          <Route path="*"           element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
    </ErrorBoundary>
  );
}

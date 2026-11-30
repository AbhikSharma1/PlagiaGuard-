import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/**
 * @param {string} [role] - 'admin' | 'teacher' — if set, also checks the user's role.
 *   Teachers can access teacher-and-above routes. Admins can access everything.
 */
export default function ProtectedRoute({ children, role }) {
  const { user, loading, isAdmin, isTeacher } = useAuth();

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-[#030712]">
      <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  if (!user) return <Navigate to="/login" replace />;

  if (role === 'admin'   && !isAdmin)   return <Navigate to="/dashboard" replace />;
  if (role === 'teacher' && !isTeacher) return <Navigate to="/dashboard" replace />;

  return children;
}

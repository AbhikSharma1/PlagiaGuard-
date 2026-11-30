import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  ShieldCheck, LogOut, LayoutDashboard, GitCompare, BarChart3, Users, Cpu,
  Sun, Moon, FolderOpen, Menu,
} from 'lucide-react';
import { useTheme } from '../hooks/useTheme';

export default function Navbar({ onMenu }) {
  const { user, logout, isAdmin, isTeacher } = useAuth();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => { logout(); navigate('/login'); };

  const navLinks = [
    { to: '/dashboard',   icon: <LayoutDashboard size={14} />, label: 'Dashboard',   show: true,    end: true },
    { to: '/compare',     icon: <GitCompare size={14} />,      label: 'Compare',     show: true,    end: true },
    { to: '/assignments', icon: <FolderOpen size={14} />,      label: 'Assignments', show: true },
    { to: '/analytics',   icon: <BarChart3 size={14} />,       label: 'Analytics',   show: isTeacher },
    { to: '/admin',       icon: <Users size={14} />,           label: 'Admin',       show: isAdmin, end: true },
  ].filter(l => l.show);

  const isActive = (to, end) => {
    if (end) return location.pathname === to;
    return location.pathname === to || location.pathname.startsWith(to + '/');
  };

  return (
    <nav className="sticky top-0 z-30 border-b border-white/10 bg-[#030712]/90 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          {/* Hamburger — opens the mobile drawer */}
          <button
            onClick={onMenu}
            className="lg:hidden p-2 -ml-1 rounded-xl border border-slate-700 text-slate-400 hover:text-white hover:border-slate-500 transition-all shrink-0"
            aria-label="Open navigation menu"
          >
            <Menu size={18} />
          </button>

          {/* Brand — only on screens without the desktop sidebar */}
          <Link to="/dashboard" className="flex lg:hidden items-center gap-1.5 font-bold text-base text-white shrink-0">
            <ShieldCheck className="text-indigo-400" size={20} />
            <span className="hidden sm:inline">PlagiaGuard</span>
          </Link>

          {/* Nav links — scrollable strip on mobile, static on desktop */}
          {user && (
            <div className="flex lg:hidden items-center gap-1 overflow-x-auto no-scrollbar -mx-1 px-1">
              {navLinks.map(({ to, icon, label, end }) => (
                <Link
                  key={to}
                  to={to}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs sm:text-sm whitespace-nowrap transition-all ${
                    isActive(to, end)
                      ? 'bg-indigo-600/20 text-indigo-400 border border-indigo-500/30'
                      : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
                  }`}
                >
                  {icon}<span className="hidden sm:inline">{label}</span>
                </Link>
              ))}
            </div>
          )}
        </div>

        {user && (
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              onClick={toggle}
              className="p-2 rounded-xl border border-slate-700 text-slate-400 hover:text-white hover:border-slate-500 transition-all"
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>

            <div className="hidden sm:flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-indigo-600/30 border border-indigo-500/40 flex items-center justify-center text-xs font-bold text-indigo-300">
                {user.name?.[0]?.toUpperCase()}
              </div>
              <div className="hidden md:block">
                <p className="text-sm text-white leading-none">{user.name}</p>
                <p className="text-xs text-slate-500 capitalize">{user.role}</p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 text-sm text-slate-400 hover:text-red-400 transition-colors px-2 py-1.5 rounded-lg hover:bg-red-500/10"
            >
              <LogOut size={15} />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        )}
      </div>
    </nav>
  );
}

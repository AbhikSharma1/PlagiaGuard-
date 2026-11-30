import { useState } from 'react';
import { NavLink, useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShieldCheck, LayoutDashboard, GitCompare, FolderOpen, BarChart3,
  Users, Cpu, LogOut, Sun, Moon, Menu, X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../hooks/useTheme';
import Navbar from './Navbar';

/**
 * App shell: sidebar (desktop ≥lg) + hamburger drawer (mobile/tablet).
 * Reuses the existing Navbar component as the top bar.
 */
export default function Layout({ children, title, subtitle, actions }) {
  const { user, logout, isAdmin, isTeacher } = useAuth();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const links = [
    { to: '/dashboard',   icon: <LayoutDashboard size={16} />, label: 'Dashboard',   show: true,    end: true },
    { to: '/compare',     icon: <GitCompare size={16} />,      label: 'Compare',     show: true,    end: true },
    { to: '/assignments', icon: <FolderOpen size={16} />,      label: 'Assignments', show: true },
    { to: '/analytics',   icon: <BarChart3 size={16} />,       label: 'Analytics',   show: isTeacher },
    { to: '/admin',       icon: <Users size={16} />,           label: 'Admin',       show: isAdmin, end: true },
  ].filter(l => l.show);

  const closeDrawer = () => setDrawerOpen(false);

  const drawer = (
    <>
      {/* Backdrop */}
      <div
        className={`fixed inset-0 z-40 bg-black/60 backdrop-blur-sm transition-opacity lg:hidden ${drawerOpen ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
        onClick={closeDrawer}
      />
      <aside
        className={`fixed left-0 top-0 bottom-0 z-50 flex flex-col w-64 max-w-[85vw] border-r border-white/10 bg-slate-950 backdrop-blur-xl transition-transform duration-300 lg:hidden ${drawerOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="px-5 h-16 flex items-center justify-between border-b border-white/10 shrink-0">
          <Link to="/dashboard" onClick={closeDrawer} className="flex items-center gap-2">
            <ShieldCheck className="text-indigo-400" size={22} />
            <span className="font-bold text-white text-lg">PlagiaGuard</span>
            <span className="flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-full bg-indigo-500/15 border border-indigo-500/25 text-indigo-400">
              <Cpu size={9} /> AI
            </span>
          </Link>
          <button onClick={closeDrawer} className="p-1.5 rounded-lg text-slate-400 hover:text-white">
            <X size={18} />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {links.map(({ to, icon, label, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={closeDrawer}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm transition-all ${
                  isActive
                    ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/30'
                    : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
                }`}
            >
              {icon}{label}
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-white/10 space-y-1 shrink-0">
          <button
            onClick={toggle}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-slate-400 hover:text-white hover:bg-white/5"
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            {theme === 'dark' ? 'Light mode' : 'Dark mode'}
          </button>
          <button
            onClick={() => { logout(); navigate('/login'); }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-slate-400 hover:text-red-400 hover:bg-red-500/10"
          >
            <LogOut size={16} /> Logout
          </button>
          <div className="flex items-center gap-2.5 px-3 pt-2">
            <div className="w-8 h-8 rounded-full bg-indigo-600/30 border border-indigo-500/40 flex items-center justify-center text-xs font-bold text-indigo-300">
              {user?.name?.[0]?.toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-sm text-white leading-none truncate">{user?.name}</p>
              <p className="text-xs text-slate-500 capitalize">{user?.role}</p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );

  return (
    <div className="min-h-screen bg-[#030712]">
      {/* Ambient glows — hidden on mobile to save paint cost */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden hidden lg:block">
        <div className="absolute top-0 left-1/4 w-[600px] h-[600px] bg-indigo-600/5 rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-[400px] h-[400px] bg-purple-600/5 rounded-full blur-3xl" />
      </div>

      {drawer}

      {/* Desktop sidebar */}
      <div className="hidden lg:block">
        <div className="fixed left-0 top-0 bottom-0 w-60 z-30 flex flex-col border-r border-white/10 bg-white/[0.03] backdrop-blur-md">
          <div className="px-5 h-16 flex items-center gap-2 border-b border-white/10 shrink-0">
            <ShieldCheck className="text-indigo-400" size={22} />
            <span className="font-bold text-white text-lg">PlagiaGuard</span>
            <span className="flex items-center gap-1 text-[10px] font-normal px-1.5 py-0.5 rounded-full bg-indigo-500/15 border border-indigo-500/25 text-indigo-400">
              <Cpu size={9} /> AI
            </span>
          </div>

          <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
            {links.map(({ to, icon, label, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm transition-all ${
                    isActive
                      ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/30'
                      : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
                  }`}
              >
                {icon}{label}
              </NavLink>
            ))}
          </nav>

          <div className="p-3 border-t border-white/10 space-y-1 shrink-0">
            <button
              onClick={toggle}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-slate-400 hover:text-white hover:bg-white/5"
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              {theme === 'dark' ? 'Light mode' : 'Dark mode'}
            </button>
            <button
              onClick={() => { logout(); navigate('/login'); }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-slate-400 hover:text-red-400 hover:bg-red-500/10"
            >
              <LogOut size={16} /> Logout
            </button>
            <div className="flex items-center gap-2.5 px-3 pt-2">
              <div className="w-8 h-8 rounded-full bg-indigo-600/30 border border-indigo-500/40 flex items-center justify-center text-xs font-bold text-indigo-300">
                {user?.name?.[0]?.toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-sm text-white leading-none truncate max-w-[120px]">{user?.name}</p>
                <p className="text-xs text-slate-500 capitalize">{user?.role}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main column — offset on desktop for the fixed sidebar */}
      <div className="relative lg:pl-60">
        <Navbar onMenu={() => setDrawerOpen(true)} />
        <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
          {(title || actions) && (
            <motion.div
              initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
              className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4"
            >
              <div className="min-w-0">
                {subtitle && (
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs text-indigo-400 font-medium uppercase tracking-wider">{subtitle}</span>
                  </div>
                )}
                {title && <h1 className="text-xl sm:text-2xl font-bold text-white truncate">{title}</h1>}
              </div>
              {actions && <div className="flex gap-3 items-center flex-wrap">{actions}</div>}
            </motion.div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}

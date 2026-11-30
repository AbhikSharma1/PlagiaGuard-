import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Users, FileText, ShieldAlert, Bot, CheckCircle, XCircle, Shield } from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
} from 'recharts';
import Layout from '../components/Layout';
import GlassCard from '../components/GlassCard';
import api from '../api';
import toast from 'react-hot-toast';

function StatCard({ icon, label, value, color, delay }) {
  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay }}>
      <GlassCard className="p-5 flex items-center gap-4">
        <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${color}`}>{icon}</div>
        <div>
          <p className="text-slate-400 text-xs">{label}</p>
          <p className="text-2xl font-bold text-white">{value}</p>
        </div>
      </GlassCard>
    </motion.div>
  );
}

const ROLE_COLORS = { admin: 'text-red-400', teacher: 'text-indigo-400', student: 'text-green-400' };
const ROLE_BG     = { admin: 'bg-red-500/15',  teacher: 'bg-indigo-500/15',  student: 'bg-green-500/15' };

export default function Admin() {
  const [analytics, setAnalytics] = useState(null);
  const [users, setUsers] = useState([]);
  const [loadingAnalytics, setLoadingAnalytics] = useState(true);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [tab, setTab] = useState('overview');

  useEffect(() => {
    api.get('/auth/admin/analytics')
      .then(r => setAnalytics(r.data))
      .catch(() => toast.error('Failed to load analytics'))
      .finally(() => setLoadingAnalytics(false));
    api.get('/auth/admin/users')
      .then(r => setUsers(r.data))
      .catch(() => toast.error('Failed to load users'))
      .finally(() => setLoadingUsers(false));
  }, []);

  const toggleUser = async (id) => {
    try {
      const { data } = await api.patch(`/auth/admin/users/${id}/toggle`);
      setUsers(us => us.map(u => u._id === id ? { ...u, isActive: data.isActive } : u));
      toast.success(data.message);
    } catch { toast.error('Failed'); }
  };

  const changeRole = async (id, role) => {
    try {
      const { data } = await api.patch(`/auth/admin/users/${id}/role`, { role });
      setUsers(us => us.map(u => u._id === id ? { ...u, role: data.role } : u));
      toast.success('Role updated');
    } catch { toast.error('Failed'); }
  };

  const tabs = [
    { key: 'overview', label: 'Overview' },
    { key: 'users',    label: `Users (${users.length})` },
  ];

  return (
    <Layout title="Admin Dashboard" subtitle="System management">
      <div className="space-y-6">
        {/* Tabs */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar">
          {tabs.map(t => (
            <button key={t.key} onClick={() => setTab(t.key)}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-all whitespace-nowrap shrink-0 ${
                tab === t.key ? 'bg-indigo-600 text-white' : 'bg-slate-800/60 text-slate-400 hover:text-white'
              }`}>
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'overview' && (
          <>
            {loadingAnalytics ? (
              <div className="py-24 flex justify-center">
                <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
              </div>
            ) : analytics && (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <StatCard delay={0.05} icon={<Users size={18} className="text-indigo-400" />}
                    label="Total Users" value={analytics.totalUsers} color="bg-indigo-500/20" />
                  <StatCard delay={0.1} icon={<FileText size={18} className="text-sky-400" />}
                    label="Total Docs" value={analytics.totalDocs} color="bg-sky-500/20" />
                  <StatCard delay={0.15} icon={<ShieldAlert size={18} className="text-orange-400" />}
                    label="Avg Similarity" value={`${analytics.avgSimilarityScore}%`} color="bg-orange-500/20" />
                  <StatCard delay={0.2} icon={<CheckCircle size={18} className="text-green-400" />}
                    label="Completed" value={analytics.completedDocs} color="bg-green-500/20" />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Role breakdown bar */}
                  <GlassCard className="p-5">
                    <p className="text-sm font-semibold text-white mb-4">Users by Role</p>
                    <ResponsiveContainer width="100%" height={160}>
                      <BarChart data={[
                        { role: 'Students', count: analytics.roleBreakdown.student || 0 },
                        { role: 'Teachers', count: analytics.roleBreakdown.teacher || 0 },
                        { role: 'Admins',   count: analytics.roleBreakdown.admin   || 0 },
                      ]}>
                        <XAxis dataKey="role" tick={{ fill: '#94a3b8', fontSize: 12 }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                        <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 12, fontSize: 12 }} />
                        <Bar dataKey="count" fill="#6366f1" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </GlassCard>

                  {/* Doc status breakdown */}
                  <GlassCard className="p-5">
                    <p className="text-sm font-semibold text-white mb-4">Document Status</p>
                    <div className="space-y-3 mt-2">
                      {[
                        { label: 'Completed',  value: analytics.completedDocs,  color: 'bg-green-500',  text: 'text-green-400' },
                        { label: 'Processing', value: analytics.processingDocs, color: 'bg-indigo-500', text: 'text-indigo-400' },
                        { label: 'Failed',     value: analytics.failedDocs,     color: 'bg-red-500',    text: 'text-red-400' },
                      ].map(({ label, value, color, text }) => {
                        const pct = analytics.totalDocs > 0 ? Math.round((value / analytics.totalDocs) * 100) : 0;
                        return (
                          <div key={label}>
                            <div className="flex justify-between mb-1">
                              <span className={`text-xs ${text}`}>{label}</span>
                              <span className="text-xs text-slate-500">{value} ({pct}%)</span>
                            </div>
                            <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                              <motion.div className={`h-full rounded-full ${color}`}
                                initial={{ width: 0 }} animate={{ width: `${pct}%` }}
                                transition={{ duration: 1, ease: 'easeOut' }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </GlassCard>
                </div>

                {/* Recent activity */}
                {analytics.recentActivity?.length > 0 && (
                  <GlassCard className="overflow-hidden">
                    <div className="px-6 py-4 border-b border-white/10">
                      <h2 className="font-semibold text-white">Recent Activity</h2>
                    </div>
                    <div className="divide-y divide-white/5">
                      {analytics.recentActivity.map(a => {
                        const color = a.overallScore >= 70 ? 'text-red-400' : a.overallScore >= 40 ? 'text-orange-400' : 'text-green-400';
                        return (
                          <div key={a._id} className="flex items-center justify-between px-6 py-3.5">
                            <div className="min-w-0">
                              <p className="text-sm text-white truncate">{a.originalName}</p>
                              <p className="text-xs text-slate-500">
                                {a.userId?.name || 'Unknown'} · {a.userId?.role || '—'} ·{' '}
                                {new Date(a.createdAt).toLocaleDateString()}
                              </p>
                            </div>
                            <div className="flex items-center gap-4 shrink-0">
                              <span className="text-xs text-purple-400">AI {a.aiContentScore || 0}%</span>
                              <span className={`text-sm font-bold ${color}`}>{a.overallScore}%</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </GlassCard>
                )}
              </>
            )}
          </>
        )}

        {tab === 'users' && (
          <GlassCard className="overflow-hidden">
            <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
              <h2 className="font-semibold text-white">User Management</h2>
              <span className="text-xs text-slate-500">{users.length} users</span>
            </div>

            {loadingUsers ? (
              <div className="py-16 flex justify-center">
                <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
              </div>
            ) : (
              <div className="divide-y divide-white/5">
                {users.map((u, i) => (
                  <motion.div key={u._id}
                    initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.03 }}
                    className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-3 px-4 sm:px-6 py-4 hover:bg-white/5 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-9 h-9 rounded-full border flex items-center justify-center text-xs font-bold ${ROLE_BG[u.role] || 'bg-slate-700'} ${ROLE_COLORS[u.role] || 'text-slate-400'}`}>
                        {u.name?.[0]?.toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-white truncate">{u.name}</p>
                        <p className="text-xs text-slate-500 truncate">{u.email} · {u.institution || '—'}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end max-w-[220px] sm:max-w-none">
                      {/* Role selector */}
                      <select
                        value={u.role}
                        onChange={e => changeRole(u._id, e.target.value)}
                        className={`text-xs rounded-lg px-2 py-1 border border-slate-700 bg-slate-800/60 focus:outline-none focus:border-indigo-500 transition-colors ${ROLE_COLORS[u.role]}`}
                      >
                        <option value="student">Student</option>
                        <option value="teacher">Teacher</option>
                        <option value="admin">Admin</option>
                      </select>

                      {/* Active toggle */}
                      <button
                        onClick={() => toggleUser(u._id)}
                        className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg transition-all ${
                          u.isActive
                            ? 'bg-green-500/15 text-green-400 hover:bg-red-500/15 hover:text-red-400'
                            : 'bg-red-500/15 text-red-400 hover:bg-green-500/15 hover:text-green-400'
                        }`}
                      >
                        {u.isActive ? <CheckCircle size={12} /> : <XCircle size={12} />}
                        {u.isActive ? 'Active' : 'Inactive'}
                      </button>

                      <span className="text-xs text-slate-600">
                        {new Date(u.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </GlassCard>
        )}
      </div>
    </Layout>
  );
}

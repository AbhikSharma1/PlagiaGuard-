import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FileText, TrendingUp, Clock, Upload, ChevronRight,
  Trash2, RefreshCw, Cpu, Sparkles, AlertCircle, Bot,
  ShieldAlert, GitCompare, RotateCcw,
} from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from 'recharts';
import Layout from '../components/Layout';
import GlassCard from '../components/GlassCard';
import UploadZone from '../components/UploadZone';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

function StatCard({ icon, label, value, sub, color, delay = 0 }) {
  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay }}>
      <GlassCard className="p-5 flex items-center gap-4">
        <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${color}`}>
          {icon}
        </div>
        <div>
          <p className="text-slate-400 text-xs">{label}</p>
          <p className="text-2xl font-bold text-white">{value}</p>
          {sub && <p className="text-xs text-slate-500 mt-0.5">{sub}</p>}
        </div>
      </GlassCard>
    </motion.div>
  );
}

function AIProcessingBadge() {
  return (
    <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/30">
      <motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}>
        <Cpu size={12} className="text-indigo-400" />
      </motion.div>
      <span className="text-xs text-indigo-400 font-medium">AI Analyzing</span>
      <span className="flex gap-0.5">
        {[0, 1, 2].map(i => (
          <motion.span key={i} className="w-1 h-1 rounded-full bg-indigo-400"
            animate={{ opacity: [0.3, 1, 0.3] }}
            transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.2 }}
          />
        ))}
      </span>
    </div>
  );
}

function ScoreMini({ score }) {
  const color = score >= 70 ? '#ef4444' : score >= 40 ? '#f97316' : '#22c55e';
  const r = 14, circ = 2 * Math.PI * r;
  const offset = circ - (score / 100) * circ;
  return (
    <div className="relative w-10 h-10 flex items-center justify-center">
      <svg width="40" height="40" className="-rotate-90 absolute">
        <circle cx="20" cy="20" r={r} fill="none" stroke="#1e293b" strokeWidth="3" />
        <circle cx="20" cy="20" r={r} fill="none" stroke={color} strokeWidth="3"
          strokeDasharray={circ} strokeDashoffset={offset} strokeLinecap="round" />
      </svg>
      <span className="text-[10px] font-bold relative z-10" style={{ color }}>{score}%</span>
    </div>
  );
}

function statusBadge(status) {
  const map = {
    completed: 'bg-green-500/20 text-green-400 border-green-500/30',
    processing: 'bg-indigo-500/20 text-indigo-400 border-indigo-500/30',
    failed: 'bg-red-500/20 text-red-400 border-red-500/30',
  };
  return `text-xs px-2 py-0.5 rounded-full border ${map[status] || map.processing}`;
}

const PIE_COLORS = ['#22c55e', '#f97316', '#ef4444'];

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs">
      <p className="text-slate-400 mb-1">{label}</p>
      {payload.map(p => (
        <p key={p.name} style={{ color: p.color }}>{p.name}: {p.value}</p>
      ))}
    </div>
  );
};

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showUpload, setShowUpload] = useState(false);
  const [migrating, setMigrating] = useState(false);
  const [roleData, setRoleData] = useState(null);
  const { user, isTeacher, isAdmin } = useAuth();
  const navigate = useNavigate();

  const fetchData = useCallback(async () => {
    try {
      const requests = [
        api.get('/documents/stats'),
        api.get('/documents'),
      ];
      // Role-specific dashboard data
      if (isTeacher) {
        requests.push(api.get('/assignments/analytics').catch(() => null));
      }
      if (isAdmin) {
        requests.push(api.get('/auth/admin/analytics').catch(() => null));
      }
      const [statsRes, docsRes, ...roleRes] = await Promise.all(requests);
      setStats(statsRes.data);
      setDocs(docsRes.data);
      if (isTeacher) setRoleData(r => ({ ...(r || {}), teacher: roleRes[0]?.data }));
      if (isAdmin)  setRoleData(r => ({ ...(r || {}), admin: roleRes[isTeacher ? 1 : 0]?.data }));
    } catch {
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  }, [isTeacher, isAdmin]);

  useEffect(() => { fetchData(); }, [fetchData]);

  useEffect(() => {
    const processing = docs.some(d => d.status === 'processing');
    if (!processing) return;
    const t = setTimeout(fetchData, 3000);
    return () => clearTimeout(t);
  }, [docs, fetchData]);

  const handleDelete = async (id, e) => {
    e.stopPropagation();
    try {
      await api.delete(`/documents/${id}`);
      toast.success('Deleted');
      fetchData();
    } catch { toast.error('Delete failed'); }
  };

  const handleRetry = async (id, e) => {
    e.stopPropagation();
    try {
      await api.post(`/documents/${id}/retry`);
      toast.success('Retry started');
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Retry failed');
    }
  };

  const handleMigrate = async () => {
    setMigrating(true);
    try {
      const { data } = await api.post('/documents/re-embed');
      if (data.count === 0) {
        toast.success('All documents already use the latest AI model.');
      } else {
        toast.success(data.message);
        setTimeout(fetchData, 5000);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Migration failed');
    } finally {
      setMigrating(false);
    }
  };

  const handleUploaded = () => {
    setShowUpload(false);
    setTimeout(fetchData, 1500);
  };

  if (loading) return (
    <Layout>
      <div className="flex flex-col items-center gap-4 py-24">
        <motion.div animate={{ rotate: 360 }} transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
          className="w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full" />
        <p className="text-slate-500 text-sm">Loading your workspace…</p>
      </div>
    </Layout>
  );

  const processingCount = docs.filter(d => d.status === 'processing').length;

  const pieData = stats?.distribution ? [
    { name: 'Low (<40%)',    value: stats.distribution.low },
    { name: 'Medium (40-70%)', value: stats.distribution.medium },
    { name: 'High (>70%)',  value: stats.distribution.high },
  ] : [];

  return (
    <Layout>
      <div className="space-y-6">

        {/* Header */}
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Sparkles size={16} className="text-indigo-400" />
              <span className="text-xs text-indigo-400 font-medium uppercase tracking-wider">AI-Powered</span>
            </div>
            <h1 className="text-2xl font-bold text-white">Dashboard</h1>
            <p className="text-slate-400 text-sm mt-0.5">Welcome back, <span className="text-white">{user?.name}</span></p>
          </div>
          <div className="flex gap-2 items-center flex-wrap">
            {processingCount > 0 && <AIProcessingBadge />}
            <button onClick={fetchData}
              className="p-2 rounded-xl border border-slate-700 text-slate-400 hover:text-white hover:border-slate-500 transition-all"
              title="Refresh">
              <RefreshCw size={16} />
            </button>
            {/* Migrate AI — only visible to teachers and admins who might have old Gemini-embedded docs */}
            {isTeacher && (
              <button
                onClick={handleMigrate}
                disabled={migrating}
                title="Re-analyze all documents with the latest AI model"
                className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-700 text-slate-400 hover:border-purple-500 hover:text-purple-400 text-sm transition-all disabled:opacity-50"
              >
                {migrating
                  ? <div className="w-3.5 h-3.5 border-2 border-purple-400 border-t-transparent rounded-full animate-spin" />
                  : <RotateCcw size={14} />}
                <span className="hidden sm:inline">{migrating ? 'Re-embedding…' : 'Migrate AI'}</span>
              </button>
            )}
            <button
              onClick={() => navigate('/compare')}
              className="hidden sm:flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-700 text-slate-300 hover:border-indigo-500 hover:text-indigo-400 text-sm transition-all"
            >
              <GitCompare size={15} /> Compare
            </button>
            <button
              onClick={() => setShowUpload(v => !v)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-sm transition-all shadow-lg shadow-indigo-500/20"
            >
              <Upload size={16} />
              <span className="hidden sm:inline">New Scan</span>
            </button>
          </div>
        </motion.div>

        {/* Upload Zone */}
        <AnimatePresence>
          {showUpload && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.3 }}>
              <GlassCard className="p-6">
                <div className="flex items-center gap-2 mb-4">
                  <Cpu size={16} className="text-indigo-400" />
                  <h2 className="text-lg font-semibold text-white">Upload for AI Analysis</h2>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 ml-auto">
                    Hybrid Engine
                  </span>
                </div>
                <UploadZone onUploaded={handleUploaded} />
              </GlassCard>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Stats Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <StatCard delay={0.05} icon={<FileText size={18} className="text-indigo-400" />}
            label="Total Scans" value={stats?.totalScans ?? 0} color="bg-indigo-500/20" />
          <StatCard delay={0.1} icon={<ShieldAlert size={18} className="text-orange-400" />}
            label="Avg. Similarity" value={`${stats?.averageScore ?? 0}%`} color="bg-orange-500/20" />
          <StatCard delay={0.15} icon={<Bot size={18} className="text-purple-400" />}
            label="Avg. AI Score" value={`${stats?.averageAIScore ?? 0}%`}
            sub="Heuristic estimate" color="bg-purple-500/20" />
          <StatCard delay={0.2} icon={<Clock size={18} className="text-sky-400" />}
            label="Processing" value={processingCount} color="bg-sky-500/20" />
        </div>

        {/* Charts Row */}
        {stats?.trend?.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Trend Chart */}
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}
              className="lg:col-span-2">
              <GlassCard className="p-5">
                <p className="text-sm font-semibold text-white mb-4">Similarity Trend (6 months)</p>
                <ResponsiveContainer width="100%" height={180}>
                  <AreaChart data={stats.trend}>
                    <defs>
                      <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="month" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} domain={[0, 100]} />
                    <Tooltip content={<CustomTooltip />} />
                    <Area type="monotone" dataKey="avgScore" name="Avg Score" stroke="#6366f1" fill="url(#scoreGrad)" strokeWidth={2} dot={{ fill: '#6366f1', r: 3 }} />
                    <Area type="monotone" dataKey="scans" name="Scans" stroke="#8b5cf6" fill="none" strokeWidth={1.5} strokeDasharray="4 2" dot={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </GlassCard>
            </motion.div>

            {/* Distribution Pie */}
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
              <GlassCard className="p-5">
                <p className="text-sm font-semibold text-white mb-4">Risk Distribution</p>
                <ResponsiveContainer width="100%" height={180}>
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="50%" innerRadius={45} outerRadius={70}
                      paddingAngle={3} dataKey="value">
                      {pieData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i]} />)}
                    </Pie>
                    <Tooltip content={<CustomTooltip />} />
                    <Legend iconType="circle" iconSize={8}
                      formatter={(v) => <span style={{ color: '#94a3b8', fontSize: 11 }}>{v}</span>} />
                  </PieChart>
                </ResponsiveContainer>
              </GlassCard>
            </motion.div>
          </div>
        )}

        {/* ── ROLE-SPECIFIC PANELS ───────────────────────────────────────── */}

        {/* ADMIN — system quick stats */}
        {isAdmin && roleData?.admin && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.28 }}>
            <GlassCard className="p-5">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-red-500/20 flex items-center justify-center">
                    <ShieldAlert size={15} className="text-red-400" />
                  </div>
                  <p className="text-sm font-semibold text-white">System Overview</p>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-red-500/15 text-red-400 border border-red-500/25">Admin</span>
                </div>
                <button onClick={() => navigate('/admin')}
                  className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1">
                  Manage <ChevronRight size={12} />
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Total Users',  value: roleData.admin.totalUsers,     color: 'text-indigo-400' },
                  { label: 'Total Docs',   value: roleData.admin.totalDocs,      color: 'text-sky-400' },
                  { label: 'Completed',    value: roleData.admin.completedDocs,  color: 'text-green-400' },
                  { label: 'Avg Score',    value: `${roleData.admin.avgSimilarityScore}%`, color: 'text-orange-400' },
                ].map(({ label, value, color }) => (
                  <div key={label} className="bg-white/5 rounded-xl p-3 text-center">
                    <p className={`text-xl font-bold ${color}`}>{value}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{label}</p>
                  </div>
                ))}
              </div>
            </GlassCard>
          </motion.div>
        )}

        {/* TEACHER — assignment summary */}
        {isTeacher && !isAdmin && roleData?.teacher && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.28 }}>
            <GlassCard className="p-5">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-purple-500/20 flex items-center justify-center">
                    <TrendingUp size={15} className="text-purple-400" />
                  </div>
                  <p className="text-sm font-semibold text-white">Assignment Summary</p>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-400 border border-purple-500/25">Teacher</span>
                </div>
                <button onClick={() => navigate('/assignments')}
                  className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1">
                  Manage <ChevronRight size={12} />
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Assignments',   value: roleData.teacher.assignmentCount,    color: 'text-indigo-400' },
                  { label: 'Submissions',   value: roleData.teacher.totalSubmissions,   color: 'text-sky-400' },
                  { label: 'Avg Similarity',value: `${roleData.teacher.avgSimilarity}%`, color: 'text-orange-400' },
                  { label: 'Avg AI Score',  value: `${roleData.teacher.avgAIScore}%`,   color: 'text-purple-400' },
                ].map(({ label, value, color }) => (
                  <div key={label} className="bg-white/5 rounded-xl p-3 text-center">
                    <p className={`text-xl font-bold ${color}`}>{value}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{label}</p>
                  </div>
                ))}
              </div>
              {roleData.teacher.recentSubmissions?.length > 0 && (
                <div className="mt-4 border-t border-white/5 pt-4 space-y-2">
                  <p className="text-xs text-slate-500 uppercase tracking-wider">Recent Submissions</p>
                  {roleData.teacher.recentSubmissions.slice(0, 4).map(s => {
                    const c = s.score >= 70 ? 'text-red-400' : s.score >= 40 ? 'text-orange-400' : 'text-green-400';
                    return (
                      <div key={s.id} className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm text-white truncate">{s.name}</p>
                          <p className="text-xs text-slate-500 truncate">{s.student} · {s.assignment}</p>
                        </div>
                        <span className={`text-sm font-bold shrink-0 ${c}`}>{s.score}%</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </GlassCard>
          </motion.div>
        )}

        {/* STUDENT — quick actions */}
        {!isTeacher && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.28 }}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <GlassCard className="p-5 flex items-center gap-4 cursor-pointer hover:border-indigo-500/40 transition-all group"
                onClick={() => navigate('/compare')}>
                <div className="w-11 h-11 rounded-xl bg-indigo-500/15 border border-indigo-500/25 flex items-center justify-center shrink-0 group-hover:bg-indigo-500/25 transition-all">
                  <GitCompare size={19} className="text-indigo-400" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">Compare Documents</p>
                  <p className="text-xs text-slate-500 mt-0.5">Side-by-side plagiarism analysis</p>
                </div>
                <ChevronRight size={16} className="text-slate-600 group-hover:text-slate-400 ml-auto shrink-0 transition-colors" />
              </GlassCard>
              <GlassCard className="p-5 flex items-center gap-4 cursor-pointer hover:border-purple-500/40 transition-all group"
                onClick={() => navigate('/assignments')}>
                <div className="w-11 h-11 rounded-xl bg-purple-500/15 border border-purple-500/25 flex items-center justify-center shrink-0 group-hover:bg-purple-500/25 transition-all">
                  <FileText size={19} className="text-purple-400" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">My Assignments</p>
                  <p className="text-xs text-slate-500 mt-0.5">View and submit assignments</p>
                </div>
                <ChevronRight size={16} className="text-slate-600 group-hover:text-slate-400 ml-auto shrink-0 transition-colors" />
              </GlassCard>
            </div>
          </motion.div>
        )}

        {/* Documents List */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}>
          <GlassCard className="overflow-hidden">
            <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
              <h2 className="font-semibold text-white">Recent Scans</h2>
              <span className="text-xs text-slate-500">{docs.length} document{docs.length !== 1 ? 's' : ''}</span>
            </div>

            {docs.length === 0 ? (
              <div className="py-20 text-center">
                <div className="w-16 h-16 rounded-2xl bg-slate-800/60 flex items-center justify-center mx-auto mb-4">
                  <FileText size={28} className="text-slate-600" />
                </div>
                <p className="text-slate-400 font-medium">No documents scanned yet</p>
                <p className="text-slate-600 text-sm mt-1">Upload a file to start AI-powered analysis</p>
                <button onClick={() => setShowUpload(true)}
                  className="mt-4 px-4 py-2 rounded-xl bg-indigo-600/20 border border-indigo-500/30 text-indigo-400 text-sm hover:bg-indigo-600/30 transition-all">
                  Upload your first document
                </button>
              </div>
            ) : (
              <div className="divide-y divide-white/5">
                {docs.map((doc, i) => (
                  <motion.div key={doc._id}
                    initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.04 }}
                    onClick={() => doc.status === 'completed' && navigate(`/results/${doc._id}`)}
                    className={`flex items-center justify-between px-6 py-4 hover:bg-white/5 transition-colors group ${doc.status === 'completed' ? 'cursor-pointer' : ''}`}
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-slate-800 flex items-center justify-center shrink-0 group-hover:bg-slate-700 transition-colors">
                        <FileText size={16} className="text-slate-400" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-white truncate">{doc.originalName}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {new Date(doc.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      {doc.status === 'processing' ? (
                        <AIProcessingBadge />
                      ) : doc.status === 'failed' ? (
                        <div className="flex items-center gap-2">
                          <div className="flex items-center gap-1.5 text-red-400 text-xs">
                            <AlertCircle size={13} /><span>Failed</span>
                          </div>
                          <button onClick={e => handleRetry(doc._id, e)}
                            className="flex items-center gap-1 text-xs px-2 py-1 rounded-lg bg-indigo-500/15 border border-indigo-500/30 text-indigo-400 hover:bg-indigo-500/25 transition-all">
                            <RotateCcw size={11} /> Retry
                          </button>
                        </div>
                      ) : (
                        <>
                          <span className={statusBadge(doc.status)}>{doc.status}</span>
                          {doc.aiContentScore > 0 && (
                            <span className="hidden sm:flex items-center gap-1 text-xs text-purple-400">
                              <Bot size={11} />{doc.aiContentScore}%
                            </span>
                          )}
                          <ScoreMini score={doc.overallScore} />
                        </>
                      )}
                      <button onClick={e => handleDelete(doc._id, e)}
                        className="text-slate-700 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100">
                        <Trash2 size={15} />
                      </button>
                      {doc.status === 'completed' && (
                        <ChevronRight size={16} className="text-slate-600 group-hover:text-slate-400 transition-colors" />
                      )}
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </GlassCard>
        </motion.div>
      </div>
    </Layout>
  );
}

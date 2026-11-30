import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  FolderOpen, FileText, ShieldAlert, Bot, BarChart3,
} from 'lucide-react';
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from 'recharts';
import Layout from '../components/Layout';
import GlassCard from '../components/GlassCard';
import api from '../api';

const PIE_COLORS = ['#22c55e', '#f97316', '#ef4444'];

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs">
      <p className="text-slate-400 mb-1">{label}</p>
      {payload.map(p => <p key={p.name} style={{ color: p.color }}>{p.name}: {p.value}</p>)}
    </div>
  );
};

function StatCard({ icon, label, value, color, delay = 0 }) {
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

export default function Analytics() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/assignments/analytics')
      .then(r => setData(r.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <Layout>
      <div className="flex flex-col items-center gap-4 py-24">
        <div className="w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-slate-500 text-sm">Loading analytics…</p>
      </div>
    </Layout>
  );

  if (!data) return (
    <Layout title="Analytics">
      <GlassCard className="p-12 text-center">
        <BarChart3 size={32} className="text-slate-600 mx-auto mb-3" />
        <p className="text-slate-400">Could not load analytics.</p>
        <p className="text-slate-600 text-sm mt-1">Create an assignment and receive submissions to see data here.</p>
      </GlassCard>
    </Layout>
  );

  const pieData = [
    { name: 'Low (<40%)',      value: data.distribution.low },
    { name: 'Medium (40-70%)', value: data.distribution.medium },
    { name: 'High (>70%)',     value: data.distribution.high },
  ];

  return (
    <Layout
      title="Analytics"
      subtitle="Teacher overview"
    >
      <div className="space-y-6">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <StatCard delay={0.05} icon={<FolderOpen size={18} className="text-indigo-400" />}
            label="Assignments" value={data.assignmentCount} color="bg-indigo-500/20" />
          <StatCard delay={0.1} icon={<FileText size={18} className="text-sky-400" />}
            label="Submissions" value={data.totalSubmissions} color="bg-sky-500/20" />
          <StatCard delay={0.15} icon={<ShieldAlert size={18} className="text-orange-400" />}
            label="Avg. Similarity" value={`${data.avgSimilarity}%`} color="bg-orange-500/20" />
          <StatCard delay={0.2} icon={<Bot size={18} className="text-purple-400" />}
            label="Avg. AI Score" value={`${data.avgAIScore}%`} color="bg-purple-500/20" />
        </div>

        {data.totalSubmissions === 0 ? (
          <GlassCard className="p-12 text-center">
            <BarChart3 size={32} className="text-slate-600 mx-auto mb-3" />
            <p className="text-slate-400">No submissions yet.</p>
            <p className="text-slate-600 text-sm mt-1">Share an assignment join code with your students to get started.</p>
          </GlassCard>
        ) : (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }} className="lg:col-span-2">
                <GlassCard className="p-5">
                  <p className="text-sm font-semibold text-white mb-4">Submissions Trend</p>
                  <ResponsiveContainer width="100%" height={200}>
                    <AreaChart data={data.trend}>
                      <defs>
                        <linearGradient id="aGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <XAxis dataKey="month" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <Tooltip content={<CustomTooltip />} />
                      <Area type="monotone" dataKey="submissions" name="Submissions" stroke="#6366f1" fill="url(#aGrad)" strokeWidth={2} />
                      <Area type="monotone" dataKey="avgScore" name="Avg Score" stroke="#8b5cf6" fill="none" strokeDasharray="4 2" />
                    </AreaChart>
                  </ResponsiveContainer>
                </GlassCard>
              </motion.div>

              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
                <GlassCard className="p-5">
                  <p className="text-sm font-semibold text-white mb-4">Risk Distribution</p>
                  <ResponsiveContainer width="100%" height={200}>
                    <PieChart>
                      <Pie data={pieData} cx="50%" cy="50%" innerRadius={45} outerRadius={70} paddingAngle={3} dataKey="value">
                        {pieData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i]} />)}
                      </Pie>
                      <Tooltip content={<CustomTooltip />} />
                      <Legend iconType="circle" iconSize={8}
                        formatter={v => <span style={{ color: '#94a3b8', fontSize: 11 }}>{v}</span>} />
                    </PieChart>
                  </ResponsiveContainer>
                </GlassCard>
              </motion.div>
            </div>

            {data.perAssignment.length > 0 && (
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}>
                <GlassCard className="p-5">
                  <p className="text-sm font-semibold text-white mb-4">Avg. Similarity by Assignment</p>
                  <ResponsiveContainer width="100%" height={Math.max(180, data.perAssignment.length * 45)}>
                    <BarChart data={data.perAssignment} layout="vertical" margin={{ left: 40 }}>
                      <XAxis type="number" domain={[0, 100]} tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis type="category" dataKey="title" width={180} tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <Tooltip content={<CustomTooltip />} />
                      <Bar dataKey="avgScore" name="Avg Score" fill="#6366f1" radius={[0, 6, 6, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </GlassCard>
              </motion.div>
            )}

            {data.recentSubmissions.length > 0 && (
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
                <GlassCard className="overflow-hidden">
                  <div className="px-6 py-4 border-b border-white/10">
                    <h2 className="font-semibold text-white">Recent Submissions</h2>
                  </div>
                  <div className="divide-y divide-white/5">
                    {data.recentSubmissions.map(s => {
                      const color = s.score >= 70 ? 'text-red-400' : s.score >= 40 ? 'text-orange-400' : 'text-green-400';
                      return (
                        <div key={s.id} className="flex items-center justify-between px-6 py-3.5">
                          <div className="min-w-0">
                            <p className="text-sm text-white truncate">{s.name}</p>
                            <p className="text-xs text-slate-500">{s.student} · {s.assignment}</p>
                          </div>
                          <div className="flex items-center gap-4 shrink-0">
                            <span className="text-xs text-purple-400">AI {s.aiScore}%</span>
                            <span className={`text-sm font-bold ${color}`}>{s.score}%</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </GlassCard>
              </motion.div>
            )}
          </>
        )}
      </div>
    </Layout>
  );
}

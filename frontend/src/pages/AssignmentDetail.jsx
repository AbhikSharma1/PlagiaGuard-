import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft, Users, FileText, Cpu, Hash, Calendar, Upload,
  RefreshCw, ChevronRight, AlertTriangle, Download, Share2,
} from 'lucide-react';
import {
  ScatterChart, Scatter, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
} from 'recharts';
import Layout from '../components/Layout';
import GlassCard from '../components/GlassCard';
import UploadBox from '../components/UploadBox';
import NetworkGraph from '../components/NetworkGraph';
import { useAuth } from '../context/AuthContext';
import api from '../api';
import toast from 'react-hot-toast';

function ScoreBadge({ score }) {
  const color = score >= 70 ? 'text-red-400 bg-red-500/15 border-red-500/30'
              : score >= 40 ? 'text-orange-400 bg-orange-500/15 border-orange-500/30'
              :               'text-green-400 bg-green-500/15 border-green-500/30';
  return (
    <span className={`text-xs px-2.5 py-1 rounded-full border font-medium ${color}`}>
      {score}%
    </span>
  );
}

export default function AssignmentDetail() {
  const { id }  = useParams();
  const navigate = useNavigate();
  const { isTeacher } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [batchResult, setBatchResult] = useState(null);
  const [batchLoading, setBatchLoading] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const [tab, setTab] = useState('submissions');

  const fetchData = async () => {
    try {
      const { data: d } = await api.get(`/assignments/${id}`);
      setData(d);
    } catch {
      toast.error('Failed to load assignment');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, [id]);

  const handleSubmit = async (file) => {
    const form = new FormData();
    form.append('file', file);
    await api.post(`/assignments/${id}/submit`, form);
    toast.success('Submitted! Analysis started.');
    setShowUpload(false);
    setTimeout(fetchData, 1500);
  };

  const handleBatchCheck = async () => {
    setBatchLoading(true);
    setBatchResult(null);
    try {
      const { data: r } = await api.post(`/assignments/${id}/batch-check`);
      setBatchResult(r);
      setTab('network');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Batch check failed');
    } finally {
      setBatchLoading(false);
    }
  };

  const handleUploadRef = async (file) => {
    const form = new FormData();
    form.append('file', file);
    await api.post(`/assignments/${id}/reference`, form);
    toast.success('Reference document added');
    fetchData();
  };

  if (loading) return (
    <Layout>
      <div className="py-24 flex justify-center">
        <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    </Layout>
  );

  if (!data) return <Layout><p className="text-slate-500">Assignment not found.</p></Layout>;

  const { assignment, submissions } = data;
  const tabs = [
    { key: 'submissions', label: `Submissions (${submissions?.length || 0})`, show: true },
    { key: 'network',     label: 'Network Graph', show: isTeacher },
    { key: 'reference',   label: 'Reference Docs', show: isTeacher },
  ].filter(t => t.show);

  return (
    <Layout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-start gap-4 flex-wrap">
          <button onClick={() => navigate('/assignments')}
            className="p-2 rounded-xl border border-slate-700 text-slate-400 hover:text-white hover:border-slate-600 transition-all shrink-0">
            <ArrowLeft size={16} />
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-bold text-white truncate">{assignment.title}</h1>
            {assignment.description && (
              <p className="text-sm text-slate-400 mt-1">{assignment.description}</p>
            )}
            <div className="flex items-center gap-4 mt-2 flex-wrap">
              {assignment.dueDate && (
                <span className="flex items-center gap-1.5 text-xs text-slate-500">
                  <Calendar size={12} /> Due {new Date(assignment.dueDate).toLocaleDateString()}
                </span>
              )}
              <span className="flex items-center gap-1.5 text-xs text-slate-500">
                <Users size={12} /> {assignment.students?.length || 0} enrolled
              </span>
              {isTeacher && (
                <span className="flex items-center gap-1.5 text-xs font-mono text-indigo-400">
                  <Hash size={12} /> {assignment.joinCode}
                  <button
                    onClick={() => { navigator.clipboard.writeText(assignment.joinCode); toast.success('Code copied!'); }}
                    className="ml-1 text-slate-500 hover:text-indigo-400"><Share2 size={11} /></button>
                </span>
              )}
            </div>
          </div>

          <div className="flex gap-2 shrink-0">
            {isTeacher && (
              <button
                onClick={handleBatchCheck}
                disabled={batchLoading || (submissions?.length || 0) < 2}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-sm font-medium transition-all"
              >
                {batchLoading
                  ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  : <Cpu size={15} />}
                Batch Check
              </button>
            )}
            {!isTeacher && (
              <button
                onClick={() => setShowUpload(v => !v)}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium transition-all"
              >
                <Upload size={15} /> Submit
              </button>
            )}
            <button onClick={fetchData}
              className="p-2 rounded-xl border border-slate-700 text-slate-400 hover:text-white transition-all">
              <RefreshCw size={16} />
            </button>
          </div>
        </div>

        {/* Student upload zone */}
        {!isTeacher && showUpload && (
          <GlassCard className="p-6">
            <h2 className="text-sm font-semibold text-white mb-4">Submit Your Document</h2>
            <UploadBox onFile={handleSubmit} buttonLabel="Submit Assignment" />
          </GlassCard>
        )}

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

        {/* Submissions tab */}
        {tab === 'submissions' && (
          <GlassCard className="overflow-hidden">
            {(!submissions || submissions.length === 0) ? (
              <div className="py-20 text-center">
                <FileText size={32} className="text-slate-600 mx-auto mb-3" />
                <p className="text-slate-400">No submissions yet.</p>
                {!isTeacher && (
                  <button onClick={() => setShowUpload(true)}
                    className="mt-4 px-4 py-2 rounded-xl bg-indigo-600/20 border border-indigo-500/30 text-indigo-400 text-sm hover:bg-indigo-600/30">
                    Submit your document
                  </button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-white/5">
                {submissions.map((s, i) => (
                  <motion.div key={s._id}
                    initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.03 }}
                    onClick={() => s.status === 'completed' && navigate(`/results/${s._id}`)}
                    className={`flex items-center justify-between px-6 py-4 hover:bg-white/5 transition-colors group ${s.status === 'completed' ? 'cursor-pointer' : ''}`}
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-slate-800 flex items-center justify-center shrink-0">
                        <FileText size={16} className="text-slate-400" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-white truncate">{s.originalName}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {s.userId?.name || 'Student'} · {new Date(s.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 shrink-0">
                      {s.status === 'processing' ? (
                        <span className="text-xs text-indigo-400 flex items-center gap-1.5">
                          <div className="w-3 h-3 border border-indigo-400 border-t-transparent rounded-full animate-spin" /> Analyzing
                        </span>
                      ) : s.status === 'failed' ? (
                        <span className="text-xs text-red-400 flex items-center gap-1.5">
                          <AlertTriangle size={12} /> Failed
                        </span>
                      ) : (
                        <>
                          {s.aiContentScore > 0 && (
                            <span className="text-xs text-purple-400">AI {s.aiContentScore}%</span>
                          )}
                          <ScoreBadge score={s.overallScore} />
                        </>
                      )}
                      {s.status === 'completed' && (
                        <ChevronRight size={16} className="text-slate-600 group-hover:text-slate-400" />
                      )}
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </GlassCard>
        )}

        {/* Network graph tab */}
        {tab === 'network' && isTeacher && (
          <GlassCard className="p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-white">Plagiarism Network</h2>
              {batchResult && (
                <span className="text-xs text-slate-500">
                  {batchResult.submissionCount} submissions · {batchResult.pairs.length} pairs compared
                </span>
              )}
            </div>
            {!batchResult ? (
              <div className="text-center py-14">
                <Cpu size={32} className="text-slate-600 mx-auto mb-3" />
                <p className="text-slate-400">Run Batch Check to generate the network graph.</p>
              </div>
            ) : (
              <>
                <NetworkGraph pairs={batchResult.pairs} height={400} />
                <div className="mt-6 divide-y divide-white/5 rounded-xl border border-white/10 overflow-hidden">
                  {batchResult.pairs
                    .sort((a, b) => b.score - a.score)
                    .map((p, i) => {
                      const color = p.score >= 70 ? 'text-red-400' : p.score >= 40 ? 'text-orange-400' : 'text-green-400';
                      return (
                        <div key={i} className="flex items-center justify-between px-4 py-3 hover:bg-white/5">
                          <span className="text-sm text-slate-300">
                            {p.studentA} <span className="text-slate-600">↔</span> {p.studentB}
                          </span>
                          <span className={`text-sm font-bold ${color}`}>{p.score}%</span>
                        </div>
                      );
                    })}
                </div>
              </>
            )}
          </GlassCard>
        )}

        {/* Reference docs tab */}
        {tab === 'reference' && isTeacher && (
          <div className="space-y-4">
            <GlassCard className="p-5">
              <h2 className="font-semibold text-white mb-4">Upload Reference Document</h2>
              <UploadBox onFile={handleUploadRef} buttonLabel="Add Reference" />
              <p className="text-xs text-slate-600 mt-3">
                Reference documents are used as the plagiarism corpus for all submissions to this assignment.
              </p>
            </GlassCard>

            {assignment.referenceDocIds?.length > 0 && (
              <GlassCard className="overflow-hidden">
                <div className="px-5 py-4 border-b border-white/10">
                  <p className="text-sm font-semibold text-white">Reference Documents ({assignment.referenceDocIds.length})</p>
                </div>
                <div className="divide-y divide-white/5">
                  {assignment.referenceDocIds.map(r => (
                    <div key={r._id} className="flex items-center gap-3 px-5 py-3.5">
                      <FileText size={15} className="text-slate-500 shrink-0" />
                      <span className="text-sm text-slate-300 flex-1 truncate">{r.originalName}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${
                        r.status === 'completed' ? 'bg-green-500/15 text-green-400' : 'bg-indigo-500/15 text-indigo-400'
                      }`}>{r.status}</span>
                    </div>
                  ))}
                </div>
              </GlassCard>
            )}
          </div>
        )}
      </div>
    </Layout>
  );
}

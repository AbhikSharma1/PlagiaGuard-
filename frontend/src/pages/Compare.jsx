import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { GitCompare, Cpu, ChevronDown, Clock } from 'lucide-react';
import Layout from '../components/Layout';
import GlassCard from '../components/GlassCard';
import api from '../api';
import toast from 'react-hot-toast';

/** Comparison history — loaded from /api/documents/history */
function History() {
  const [history, setHistory] = useState(null);

  useEffect(() => {
    api.get('/documents/history')
      .then(r => setHistory(r.data))
      .catch(() => {});
  }, []);

  if (!history || history.length === 0) return null;

  return (
    <GlassCard className="overflow-hidden">
      <div className="px-6 py-4 border-b border-white/10 flex items-center gap-2">
        <Clock size={15} className="text-slate-500" />
        <h2 className="font-semibold text-white">Comparison History</h2>
      </div>
      <div className="divide-y divide-white/5">
        {history.map(h => {
          const color = h.overallScore >= 70 ? 'text-red-400' : h.overallScore >= 40 ? 'text-orange-400' : 'text-green-400';
          return (
            <div key={h._id} className="flex items-center justify-between px-6 py-3.5">
              <div className="min-w-0">
                <p className="text-sm text-white truncate">
                  {h.docAName} <span className="text-slate-600">vs</span> {h.docBName}
                </p>
                <p className="text-xs text-slate-500">{new Date(h.createdAt).toLocaleString()}</p>
              </div>
              <span className={`text-sm font-bold ${color}`}>{h.overallScore}%</span>
            </div>
          );
        })}
      </div>
    </GlassCard>
  );
}

const MATCH_COLORS = {
  exact: { bg: 'bg-red-500/10 border-l-2 border-red-500', text: 'text-red-300', badge: 'bg-red-500/20 text-red-400' },
  paraphrase: { bg: 'bg-orange-500/10 border-l-2 border-orange-500', text: 'text-orange-300', badge: 'bg-orange-500/20 text-orange-400' },
  original: { bg: '', text: 'text-slate-300', badge: 'bg-green-500/20 text-green-400' },
};

function DocSelect({ label, docs, value, onChange }) {
  return (
    <div className="flex-1">
      <label className="block text-xs text-slate-400 mb-1.5">{label}</label>
      <div className="relative">
        <select
          value={value}
          onChange={e => onChange(e.target.value)}
          className="w-full bg-slate-800/60 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white appearance-none focus:outline-none focus:border-indigo-500 transition-colors pr-8"
        >
          <option value="">Select document...</option>
          {docs.map(d => (
            <option key={d._id} value={d._id}>{d.originalName}</option>
          ))}
        </select>
        <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
      </div>
    </div>
  );
}

export default function Compare() {
  const [docs, setDocs] = useState([]);
  const [docAId, setDocAId] = useState('');
  const [docBId, setDocBId] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get('/documents')
      .then(r => setDocs(r.data.filter(d => d.status === 'completed')))
      .catch(() => toast.error('Failed to load documents'));
  }, []);

  const handleCompare = async () => {
    if (!docAId || !docBId) return toast.error('Select two documents');
    if (docAId === docBId) return toast.error('Select two different documents');
    setLoading(true);
    setResult(null);
    try {
      const { data } = await api.post('/documents/compare', { docAId, docBId });
      setResult(data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Comparison failed');
    } finally {
      setLoading(false);
    }
  };

  const scoreColor = (s) => s >= 70 ? 'text-red-400' : s >= 40 ? 'text-orange-400' : 'text-green-400';

  return (
    <Layout>
      <div className="space-y-6">

        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
          <div className="flex items-center gap-2 mb-1">
            <GitCompare size={16} className="text-indigo-400" />
            <span className="text-xs text-indigo-400 font-medium uppercase tracking-wider">Document Comparison</span>
          </div>
          <h1 className="text-2xl font-bold text-white">Compare Documents</h1>
          <p className="text-slate-400 text-sm mt-0.5">Select two analyzed documents to compare them side-by-side</p>
        </motion.div>

        <GlassCard className="p-6">
          <div className="flex flex-col sm:flex-row gap-4 items-end">
            <DocSelect label="Document A" docs={docs} value={docAId} onChange={setDocAId} />
            <div className="flex items-center justify-center pb-2.5">
              <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center">
                <GitCompare size={14} className="text-slate-400" />
              </div>
            </div>
            <DocSelect label="Document B" docs={docs} value={docBId} onChange={setDocBId} />
            <button
              onClick={handleCompare}
              disabled={loading || !docAId || !docBId}
              className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-medium text-sm transition-all flex items-center gap-2 shrink-0"
            >
              {loading
                ? <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Comparing...</>
                : <><Cpu size={15} /> Compare</>}
            </button>
          </div>
        </GlassCard>

        {result && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
            {/* Score Banner */}
            <GlassCard className="p-5 flex items-center justify-between flex-wrap gap-4">
              <div>
                <p className="text-xs text-slate-500 mb-1">Overall Similarity</p>
                <span className={`text-4xl font-bold ${scoreColor(result.overallScore)}`}>
                  {result.overallScore}%
                </span>
              </div>
              <div className="text-right">
                <p className="text-sm text-slate-400">
                  <span className="text-white font-medium">{result.docA.name}</span>
                  <span className="text-slate-600 mx-2">vs</span>
                  <span className="text-white font-medium">{result.docB.name}</span>
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {result.chunks.filter(c => c.matchType !== 'original').length} flagged sentences out of {result.chunks.length}
                </p>
              </div>
            </GlassCard>

            {/* Side-by-side chunks */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <GlassCard className="p-5">
                <p className="text-sm font-semibold text-white mb-3 truncate">{result.docA.name}</p>
                <div className="space-y-2 max-h-[600px] overflow-y-auto">
                  {result.chunks.map((c, i) => {
                    const s = MATCH_COLORS[c.matchType];
                    return (
                      <div key={i} className={`px-4 py-3 rounded-xl ${s.bg}`}>
                        <div className="flex items-start justify-between gap-2">
                          <p className={`text-sm leading-relaxed ${s.text}`}>{c.text}</p>
                          <span className={`text-xs px-2 py-0.5 rounded-full shrink-0 ${s.badge}`}>
                            {c.similarityScore}%
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </GlassCard>

              <GlassCard className="p-5">
                <p className="text-sm font-semibold text-white mb-3 truncate">{result.docB.name}</p>
                <div className="space-y-2 max-h-[600px] overflow-y-auto">
                  {result.chunks.map((c, i) => {
                    const s = MATCH_COLORS[c.matchType];
                    return (
                      <div key={i} className={`px-4 py-3 rounded-xl ${s.bg}`}>
                        {c.matchedText ? (
                          <p className={`text-sm leading-relaxed italic ${s.text}`}>"{c.matchedText}"</p>
                        ) : (
                          <p className="text-sm text-slate-600 italic">No match found</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </GlassCard>
            </div>
          </motion.div>
        )}

        {!result && !loading && docs.length === 0 && (
          <GlassCard className="p-12 text-center">
            <GitCompare size={32} className="text-slate-600 mx-auto mb-3" />
            <p className="text-slate-400">No completed documents found.</p>
            <p className="text-slate-600 text-sm mt-1">Upload and analyze documents first.</p>
          </GlassCard>
        )}

        {/* Comparison history */}
        <History />
      </div>
    </Layout>
  );
}

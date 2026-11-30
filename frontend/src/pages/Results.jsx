import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft, AlertTriangle, CheckCircle, Copy,
  Cpu, LayoutList, Columns, FileDown, Bot, ChevronDown, ChevronUp,
} from 'lucide-react';
import Papa from 'papaparse';
import { pdf } from '@react-pdf/renderer';
import ReportPdfDocument from '../components/reportPdf';
import Layout from '../components/Layout';
import GlassCard from '../components/GlassCard';
import api from '../api';
import toast from 'react-hot-toast';

const SIZE = 180, STROKE = 14, R = (SIZE - STROKE) / 2, CIRC = 2 * Math.PI * R;

function ScoreRing({ score }) {
  const color = score >= 70 ? '#ef4444' : score >= 40 ? '#f97316' : '#22c55e';
  const label = score >= 70 ? 'High Risk' : score >= 40 ? 'Moderate' : 'Low Risk';
  const offset = CIRC - (score / 100) * CIRC;
  return (
    <div className="relative flex items-center justify-center">
      <svg width={SIZE} height={SIZE} className="-rotate-90">
        <circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke="#1e293b" strokeWidth={STROKE} />
        <motion.circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke={color} strokeWidth={STROKE}
          strokeLinecap="round" strokeDasharray={CIRC}
          initial={{ strokeDashoffset: CIRC }} animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1.6, ease: 'easeOut' }} />
      </svg>
      <div className="absolute flex flex-col items-center">
        <motion.span className="text-4xl font-bold" style={{ color }}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }}>
          {score}%
        </motion.span>
        <span className="text-xs font-medium mt-0.5" style={{ color }}>{label}</span>
        <span className="text-xs text-slate-500 mt-0.5">similarity</span>
      </div>
    </div>
  );
}

// Heatmap bar: each chunk is a colored cell
function SimilarityHeatmap({ chunks }) {
  return (
    <div>
      <p className="text-xs text-slate-500 uppercase tracking-wider mb-2">Similarity Heatmap</p>
      <div className="flex flex-wrap gap-0.5">
        {chunks.map((c, i) => {
          const color = c.matchType === 'exact' ? '#ef4444'
            : c.matchType === 'paraphrase' ? '#f97316' : '#22c55e';
          return (
            <div key={i} title={`Sentence ${i + 1}: ${c.similarityScore}% (${c.matchType})`}
              style={{ backgroundColor: color, opacity: 0.3 + (c.similarityScore / 100) * 0.7 }}
              className="w-4 h-4 rounded-sm cursor-default transition-opacity hover:opacity-100" />
          );
        })}
      </div>
      <div className="flex items-center gap-4 mt-2">
        {[['#22c55e', 'Original'], ['#f97316', 'Paraphrase'], ['#ef4444', 'Exact']].map(([c, l]) => (
          <div key={l} className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-sm" style={{ backgroundColor: c }} />
            <span className="text-xs text-slate-500">{l}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

const CHUNK_STYLES = {
  exact: {
    bg: 'bg-red-500/8 border-l-2 border-red-500/60',
    text: 'text-red-200',
    badge: 'bg-red-500/20 text-red-400 border-red-500/30',
    label: 'Exact Match',
    dot: 'bg-red-400',
  },
  paraphrase: {
    bg: 'bg-orange-500/8 border-l-2 border-orange-500/60',
    text: 'text-orange-200',
    badge: 'bg-orange-500/20 text-orange-400 border-orange-500/30',
    label: 'Paraphrase',
    dot: 'bg-orange-400',
  },
  original: {
    bg: '',
    text: 'text-slate-300',
    badge: 'bg-green-500/20 text-green-400 border-green-500/30',
    label: 'Original',
    dot: 'bg-green-400',
  },
};

function ChunkCard({ chunk, index }) {
  const s = CHUNK_STYLES[chunk.matchType];
  const [expanded, setExpanded] = useState(false);
  const hasMatch = chunk.matchType !== 'original' && chunk.matchedText;

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.015 }}
      className={`px-5 py-4 rounded-xl mb-2 ${s.bg}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 flex-1 min-w-0">
          <span className="text-xs text-slate-600 mt-1 shrink-0 w-5 text-right">{chunk.index + 1}</span>
          <p className={`text-sm leading-relaxed ${s.text}`}>{chunk.text}</p>
        </div>
        <div className="flex flex-col items-end gap-1.5 shrink-0">
          <span className={`text-xs px-2 py-0.5 rounded-full border ${s.badge}`}>{s.label}</span>
          {chunk.matchType !== 'original' && (
            <span className="text-xs text-slate-500">{chunk.similarityScore}% match</span>
          )}
        </div>
      </div>

      {chunk.matchedSource && (
        <div className="mt-2 ml-8 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <AlertTriangle size={10} className="text-orange-400 shrink-0" />
            <span>Source: <span className="text-orange-400">{chunk.matchedSource}</span></span>
          </div>
          {hasMatch && (
            <button onClick={() => setExpanded(v => !v)}
              className="flex items-center gap-1 text-xs text-slate-500 hover:text-slate-300 transition-colors">
              {expanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
              {expanded ? 'Hide match' : 'Show match'}
            </button>
          )}
        </div>
      )}

      <AnimatePresence>
        {expanded && hasMatch && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }} className="mt-3 ml-8">
            <div className="bg-slate-800/60 rounded-lg p-3 border border-slate-700">
              <p className="text-xs text-slate-500 mb-1">Matched text from source:</p>
              <p className="text-xs text-slate-300 leading-relaxed italic">"{chunk.matchedText}"</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function SideBySideView({ chunks }) {
  const flagged = chunks.filter(c => c.matchType !== 'original');
  const original = chunks.filter(c => c.matchType === 'original');
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div>
        <div className="flex items-center gap-2 mb-3 px-1">
          <div className="w-2 h-2 rounded-full bg-red-400" />
          <span className="text-sm font-medium text-slate-300">Flagged ({flagged.length})</span>
        </div>
        <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
          {flagged.length === 0
            ? <div className="text-center py-10 text-slate-600 text-sm">No flagged content</div>
            : flagged.map((c, i) => <ChunkCard key={c.index} chunk={c} index={i} />)}
        </div>
      </div>
      <div>
        <div className="flex items-center gap-2 mb-3 px-1">
          <div className="w-2 h-2 rounded-full bg-green-400" />
          <span className="text-sm font-medium text-slate-300">Original ({original.length})</span>
        </div>
        <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
          {original.length === 0
            ? <div className="text-center py-10 text-slate-600 text-sm">No original content</div>
            : original.map((c, i) => <ChunkCard key={c.index} chunk={c} index={i} />)}
        </div>
      </div>
    </div>
  );
}

export default function Results() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [doc, setDoc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [viewMode, setViewMode] = useState('list');
  const [viewLevel, setViewLevel] = useState('sentence'); // 'sentence' | 'paragraph'
  const [pdfLoading, setPdfLoading] = useState(false);

  useEffect(() => {
    api.get(`/documents/${id}`)
      .then(r => setDoc(r.data))
      .catch(() => toast.error('Failed to load results'))
      .finally(() => setLoading(false));
  }, [id]);

  const exportJSON = () => {
    const exportData = {
      document: doc.originalName,
      analyzedAt: doc.createdAt,
      overallSimilarity: `${doc.overallScore}%`,
      aiContentScore: `${doc.aiContentScore}%`,
      aiContentLabel: doc.aiContentLabel,
      engine: 'PlagiaGuard Hybrid (Semantic + TF-IDF + Jaccard + N-gram)',
      summary: {
        exact: doc.chunks.filter(c => c.matchType === 'exact').length,
        paraphrase: doc.chunks.filter(c => c.matchType === 'paraphrase').length,
        original: doc.chunks.filter(c => c.matchType === 'original').length,
      },
      chunks: doc.chunks.map(({ text, index, matchType, similarityScore, matchedSource, matchedText }) => ({
        index, text, matchType, similarityScore, matchedSource, matchedText,
      })),
    };
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `PlagiaGuard-${doc.originalName}-report.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('JSON report exported');
  };

  const exportCSV = () => {
    const rows = doc.chunks.map(({ index, text, matchType, similarityScore, matchedSource }) => ({
      'Sentence #': index + 1,
      'Text': text,
      'Match Type': matchType,
      'Similarity Score (%)': similarityScore,
      'Matched Source': matchedSource || '',
    }));
    const csv = Papa.unparse(rows);
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `PlagiaGuard-${doc.originalName}-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('CSV report exported');
  };

  const exportPDF = async () => {
    setPdfLoading(true);
    try {
      const blob = await pdf(
        <ReportPdfDocument doc={doc} />
      ).toBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `PlagiaGuard-${doc.originalName}-report.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('PDF report exported');
    } catch (err) {
      console.error(err);
      toast.error('PDF export failed');
    } finally {
      setPdfLoading(false);
    }
  };

  if (loading) return (
    <Layout>
      <div className="flex flex-col items-center gap-4 py-24">
        <motion.div animate={{ rotate: 360 }} transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
          className="w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full" />
        <p className="text-slate-500 text-sm">Loading AI analysis...</p>
      </div>
    </Layout>
  );

  if (!doc) return null;

  const activeChunks = viewLevel === 'paragraph' && doc.paragraphChunks?.length
    ? doc.paragraphChunks
    : doc.chunks;

  const counts = {
    exact:      activeChunks.filter(c => c.matchType === 'exact').length,
    paraphrase: activeChunks.filter(c => c.matchType === 'paraphrase').length,
    original:   activeChunks.filter(c => c.matchType === 'original').length,
  };

  const filtered = filter === 'all' ? activeChunks : activeChunks.filter(c => c.matchType === filter);

  return (
    <Layout>
      <div className="space-y-6">
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate('/dashboard')}
              className="p-2 rounded-xl border border-slate-700 text-slate-400 hover:text-white hover:border-slate-600 transition-all">
              <ArrowLeft size={16} />
            </button>
            <div>
              <h1 className="text-xl font-bold text-white truncate max-w-sm">{doc.originalName}</h1>
              <div className="flex items-center gap-2 mt-0.5">
                <Cpu size={11} className="text-indigo-400" />
                <span className="text-xs text-indigo-400">Hybrid AI Analysis</span>
                <span className="text-slate-600">·</span>
                <span className="text-xs text-slate-500">{new Date(doc.createdAt).toLocaleString()}</span>
              </div>
            </div>
          </div>
          <div className="flex gap-2 flex-wrap justify-end">
            <button onClick={exportCSV}
              className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-700 text-slate-300 hover:border-green-500 hover:text-green-400 text-sm transition-all">
              <FileDown size={14} /> CSV
            </button>
            <button onClick={exportJSON}
              className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-700 text-slate-300 hover:border-indigo-500 hover:text-indigo-400 text-sm transition-all">
              <FileDown size={14} /> JSON
            </button>
            <button onClick={exportPDF} disabled={pdfLoading}
              className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-700 text-slate-300 hover:border-orange-500 hover:text-orange-400 text-sm transition-all disabled:opacity-50">
              {pdfLoading
                ? <div className="w-4 h-4 border-2 border-orange-400 border-t-transparent rounded-full animate-spin" />
                : <FileDown size={14} />} PDF
            </button>
          </div>
        </motion.div>

        {/* Overview */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <GlassCard className="p-6 flex flex-col items-center justify-center">
            <ScoreRing score={doc.overallScore} />
            <p className="text-slate-500 text-xs mt-3 text-center">{doc.chunks.length} sentences analyzed</p>
          </GlassCard>

          <GlassCard className="p-6">
            <p className="text-xs text-slate-500 uppercase tracking-wider mb-4">Breakdown</p>
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: 'Exact', count: counts.exact, icon: <AlertTriangle size={16} />, color: 'text-red-400', bg: 'bg-red-500/15', bar: 'bg-red-500' },
                { label: 'Paraphrase', count: counts.paraphrase, icon: <Copy size={16} />, color: 'text-orange-400', bg: 'bg-orange-500/15', bar: 'bg-orange-500' },
                { label: 'Original', count: counts.original, icon: <CheckCircle size={16} />, color: 'text-green-400', bg: 'bg-green-500/15', bar: 'bg-green-500' },
              ].map(({ label, count, icon, color, bg, bar }) => {
                const pct = doc.chunks.length ? Math.round((count / doc.chunks.length) * 100) : 0;
                return (
                  <div key={label} className="flex flex-col gap-2">
                    <div className={`w-8 h-8 rounded-lg ${bg} flex items-center justify-center ${color}`}>{icon}</div>
                    <span className={`text-xl font-bold ${color}`}>{count}</span>
                    <p className="text-xs text-slate-400">{label}</p>
                    <div className="h-1 rounded-full bg-slate-800 overflow-hidden">
                      <motion.div className={`h-full rounded-full ${bar}`}
                        initial={{ width: 0 }} animate={{ width: `${pct}%` }}
                        transition={{ duration: 1, delay: 0.5, ease: 'easeOut' }} />
                    </div>
                    <span className="text-xs text-slate-600">{pct}%</span>
                  </div>
                );
              })}
            </div>
          </GlassCard>

          {/* AI Content Score */}
          <GlassCard className="p-6">
            <div className="flex items-center gap-2 mb-3">
              <Bot size={16} className="text-purple-400" />
              <p className="text-xs text-slate-500 uppercase tracking-wider">AI Content Analysis</p>
            </div>
            <div className="flex flex-col items-center justify-center h-28">
              <div className="relative w-20 h-20">
                <svg width="80" height="80" className="-rotate-90">
                  <circle cx="40" cy="40" r="32" fill="none" stroke="#1e293b" strokeWidth="6" />
                  <motion.circle cx="40" cy="40" r="32" fill="none" stroke="#a855f7" strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 32}
                    initial={{ strokeDashoffset: 2 * Math.PI * 32 }}
                    animate={{ strokeDashoffset: 2 * Math.PI * 32 - ((doc.aiContentScore || 0) / 100) * 2 * Math.PI * 32 }}
                    transition={{ duration: 1.4, ease: 'easeOut' }} />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-lg font-bold text-purple-400">{doc.aiContentScore || 0}%</span>
                </div>
              </div>
              <p className="text-sm font-medium text-purple-300 mt-2">{doc.aiContentLabel || 'Not analyzed'}</p>
              <p className="text-xs text-slate-600 mt-1 text-center">Heuristic estimate only</p>
            </div>
          </GlassCard>
        </div>

        {/* Heatmap */}
        {doc.chunks.length > 0 && (
          <GlassCard className="p-5">
            <SimilarityHeatmap chunks={doc.chunks} />
          </GlassCard>
        )}

        {/* Chunk Analysis */}
        <GlassCard className="overflow-hidden">
          <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <h2 className="font-semibold text-white">Analysis</h2>
              {/* Level toggle: sentence / paragraph */}
              {doc.paragraphChunks?.length > 0 && (
                <div className="flex rounded-lg border border-slate-700 overflow-hidden text-xs">
                  <button onClick={() => setViewLevel('sentence')}
                    className={`px-3 py-1.5 transition-colors ${viewLevel === 'sentence' ? 'bg-slate-700 text-white' : 'text-slate-500 hover:text-white'}`}>
                    Sentence
                  </button>
                  <button onClick={() => setViewLevel('paragraph')}
                    className={`px-3 py-1.5 transition-colors ${viewLevel === 'paragraph' ? 'bg-slate-700 text-white' : 'text-slate-500 hover:text-white'}`}>
                    Paragraph
                  </button>
                </div>
              )}
            </div>
            <div className="flex items-center gap-3">
              <div className="flex rounded-lg border border-slate-700 overflow-hidden">
                <button onClick={() => setViewMode('list')}
                  className={`p-1.5 transition-colors ${viewMode === 'list' ? 'bg-slate-700 text-white' : 'text-slate-500 hover:text-slate-300'}`}
                  title="List view"><LayoutList size={14} /></button>
                <button onClick={() => setViewMode('sidebyside')}
                  className={`p-1.5 transition-colors ${viewMode === 'sidebyside' ? 'bg-slate-700 text-white' : 'text-slate-500 hover:text-slate-300'}`}
                  title="Side-by-side view"><Columns size={14} /></button>
              </div>

              {viewMode === 'list' && (
                <div className="flex gap-1.5 flex-wrap">
                  {[
                    { key: 'all', label: `All (${doc.chunks.length})` },
                    { key: 'exact', label: `Exact (${counts.exact})` },
                    { key: 'paraphrase', label: `Paraphrase (${counts.paraphrase})` },
                    { key: 'original', label: `Original (${counts.original})` },
                  ].map(({ key, label }) => (
                    <button key={key} onClick={() => setFilter(key)}
                      className={`text-xs px-3 py-1.5 rounded-lg transition-all ${filter === key ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'}`}>
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="p-4">
            <AnimatePresence mode="wait">
              {viewMode === 'sidebyside' ? (
                <motion.div key="side" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <SideBySideView chunks={doc.chunks} />
                </motion.div>
              ) : (
                <motion.div key="list" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  className="max-h-[600px] overflow-y-auto">
                  {filtered.length === 0
                    ? <div className="py-12 text-center text-slate-500">No chunks match this filter.</div>
                    : filtered.map((chunk, i) => <ChunkCard key={chunk.index} chunk={chunk} index={i} />)}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </GlassCard>

        {/* Legend */}
        <div className="flex items-center gap-6 px-2 pb-4 flex-wrap">
          {Object.entries(CHUNK_STYLES).map(([key, s]) => (
            <div key={key} className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${s.dot}`} />
              <span className="text-xs text-slate-500">{s.label}</span>
            </div>
          ))}
          <span className="text-xs text-slate-600 ml-auto flex items-center gap-1">
            <Cpu size={10} className="text-indigo-400" />
            Hybrid: Semantic + TF-IDF + Jaccard + N-gram
          </span>
        </div>
      </div>
    </Layout>
  );
}

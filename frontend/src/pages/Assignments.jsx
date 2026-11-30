import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FolderOpen, Plus, LogIn, Calendar, Hash, Users, Archive,
  CheckCircle, Trash2, ChevronRight,
} from 'lucide-react';
import Layout from '../components/Layout';
import GlassCard from '../components/GlassCard';
import { useAuth } from '../context/AuthContext';
import api from '../api';
import toast from 'react-hot-toast';

function CreateModal({ onClose, onCreate }) {
  const [form, setForm] = useState({ title: '', description: '', dueDate: '' });
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return toast.error('Title is required');
    setBusy(true);
    try {
      await onCreate(form);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
      <motion.div initial={{ opacity: 0, scale: .95 }} animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md bg-slate-900 border border-white/10 rounded-2xl p-6 shadow-2xl">
        <h2 className="text-lg font-semibold text-white mb-5">Create Assignment</h2>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Title *</label>
            <input type="text" value={form.title}
              onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
              className="w-full bg-slate-800/60 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500"
              placeholder="Assignment 1 — Literature Review" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Description</label>
            <textarea value={form.description} rows={3}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              className="w-full bg-slate-800/60 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white resize-none focus:outline-none focus:border-indigo-500"
              placeholder="Optional instructions…" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Due Date</label>
            <input type="date" value={form.dueDate}
              onChange={e => setForm(f => ({ ...f, dueDate: e.target.value }))}
              className="w-full bg-slate-800/60 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500" />
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose}
              className="flex-1 py-2.5 rounded-xl border border-slate-700 text-slate-400 hover:text-white text-sm transition-all">
              Cancel
            </button>
            <button type="submit" disabled={busy}
              className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-medium text-sm transition-all">
              {busy ? 'Creating…' : 'Create'}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

function JoinModal({ onClose, onJoin }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!code.trim()) return toast.error('Enter a join code');
    setBusy(true);
    try {
      await onJoin(code.trim().toUpperCase());
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
      <motion.div initial={{ opacity: 0, scale: .95 }} animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-sm bg-slate-900 border border-white/10 rounded-2xl p-6 shadow-2xl">
        <h2 className="text-lg font-semibold text-white mb-5">Join Assignment</h2>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Join Code</label>
            <input type="text" value={code}
              onChange={e => setCode(e.target.value.toUpperCase())}
              className="w-full bg-slate-800/60 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white font-mono tracking-widest focus:outline-none focus:border-indigo-500 uppercase"
              placeholder="A1B2C3D4" maxLength={8} />
          </div>
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose}
              className="flex-1 py-2.5 rounded-xl border border-slate-700 text-slate-400 hover:text-white text-sm">
              Cancel
            </button>
            <button type="submit" disabled={busy}
              className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-medium text-sm">
              {busy ? 'Joining…' : 'Join'}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

export default function Assignments() {
  const { isTeacher } = useAuth();
  const navigate = useNavigate();
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [showJoin, setShowJoin] = useState(false);

  const fetchAssignments = useCallback(async () => {
    try {
      const endpoint = isTeacher ? '/assignments/mine' : '/assignments/joined/list';
      const { data } = await api.get(endpoint);
      setAssignments(data);
    } catch {
      toast.error('Failed to load assignments');
    } finally {
      setLoading(false);
    }
  }, [isTeacher]);

  useEffect(() => { fetchAssignments(); }, [fetchAssignments]);

  const createAssignment = async (form) => {
    const { data } = await api.post('/assignments', form);
    toast.success('Assignment created');
    setAssignments(a => [data, ...a]);
  };

  const joinAssignment = async (code) => {
    await api.post('/assignments/join', { joinCode: code });
    toast.success('Joined successfully');
    fetchAssignments();
  };

  const archiveAssignment = async (id, e) => {
    e.stopPropagation();
    await api.patch(`/assignments/${id}`, { isArchived: true });
    toast.success('Archived');
    setAssignments(a => a.filter(x => x._id !== id));
  };

  const actions = isTeacher
    ? <button onClick={() => setShowCreate(true)}
        className="flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-sm transition-all">
        <Plus size={16} /> New Assignment
      </button>
    : <button onClick={() => setShowJoin(true)}
        className="flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-sm transition-all">
        <LogIn size={16} /> Join Assignment
      </button>;

  return (
    <Layout title="Assignments" subtitle={isTeacher ? 'Manage your assignments' : 'Your enrolled assignments'} actions={actions}>
      <AnimatePresence>
        {showCreate && <CreateModal onClose={() => setShowCreate(false)} onCreate={createAssignment} />}
        {showJoin   && <JoinModal  onClose={() => setShowJoin(false)}  onJoin={joinAssignment} />}
      </AnimatePresence>

      {loading ? (
        <div className="flex justify-center py-24">
          <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : assignments.length === 0 ? (
        <GlassCard className="p-16 text-center">
          <FolderOpen size={36} className="text-slate-600 mx-auto mb-4" />
          <p className="text-slate-400 font-medium text-lg">No assignments yet</p>
          <p className="text-slate-600 text-sm mt-2">
            {isTeacher ? 'Create your first assignment to get started.' : 'Ask your teacher for a join code.'}
          </p>
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {assignments.map((a, i) => (
            <motion.div key={a._id}
              initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              onClick={() => navigate(`/assignments/${a._id}`)}
              className="cursor-pointer"
            >
              <GlassCard className="p-5 hover:border-indigo-500/40 transition-all group">
                <div className="flex items-start justify-between mb-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center">
                    <FolderOpen size={18} className="text-indigo-400" />
                  </div>
                  <div className="flex gap-2">
                    {isTeacher && (
                      <button onClick={e => archiveAssignment(a._id, e)}
                        className="p-1.5 rounded-lg text-slate-600 hover:text-orange-400 hover:bg-orange-500/10 transition-all opacity-0 group-hover:opacity-100">
                        <Archive size={14} />
                      </button>
                    )}
                    <ChevronRight size={16} className="text-slate-600 group-hover:text-slate-400 transition-colors mt-1" />
                  </div>
                </div>

                <h3 className="font-semibold text-white text-sm leading-tight mb-2 line-clamp-2">{a.title}</h3>
                {a.description && (
                  <p className="text-xs text-slate-500 line-clamp-2 mb-3">{a.description}</p>
                )}

                <div className="flex items-center gap-4 text-xs text-slate-500">
                  {a.dueDate && (
                    <span className="flex items-center gap-1">
                      <Calendar size={11} />
                      {new Date(a.dueDate).toLocaleDateString()}
                    </span>
                  )}
                  {isTeacher && (
                    <span className="flex items-center gap-1">
                      <Users size={11} /> {a.students?.length || 0} students
                    </span>
                  )}
                  {!isTeacher && a.teacherId && (
                    <span className="flex items-center gap-1">
                      <CheckCircle size={11} className="text-green-400" /> {a.teacherId.name}
                    </span>
                  )}
                </div>

                {isTeacher && (
                  <div className="mt-3 pt-3 border-t border-white/5 flex items-center gap-2">
                    <Hash size={11} className="text-slate-500" />
                    <span className="text-xs font-mono text-indigo-400 tracking-wider">{a.joinCode}</span>
                    <button
                      onClick={e => { e.stopPropagation(); navigator.clipboard.writeText(a.joinCode); toast.success('Copied!'); }}
                      className="ml-auto text-xs text-slate-600 hover:text-indigo-400 transition-colors"
                    >Copy</button>
                  </div>
                )}
              </GlassCard>
            </motion.div>
          ))}
        </div>
      )}
    </Layout>
  );
}

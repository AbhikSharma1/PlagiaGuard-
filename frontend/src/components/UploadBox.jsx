import { useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { motion, AnimatePresence } from 'framer-motion';
import { UploadCloud, FileText, X } from 'lucide-react';
import toast from 'react-hot-toast';

/**
 * Small reusable drag-and-drop file box.
 * props: onFile(file) — async; buttonLabel
 */
export default function UploadBox({ onFile, buttonLabel = 'Analyze' }) {
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);

  const onDrop = useCallback(accepted => { if (accepted[0]) setFile(accepted[0]); }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'text/plain': ['.txt'],
      'application/pdf': ['.pdf'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
    },
    maxFiles: 1,
    maxSize: 10 * 1024 * 1024,
    disabled: busy,
  });

  const submit = async () => {
    if (!file || busy) return;
    setBusy(true);
    try {
      await onFile(file);
      setFile(null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Upload failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div
        {...getRootProps()}
        className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all
          ${isDragActive ? 'border-indigo-400 bg-indigo-500/10' : 'border-slate-600 hover:border-indigo-500'}`}
      >
        <input {...getInputProps()} />
        <UploadCloud size={30} className={`mx-auto mb-2 ${isDragActive ? 'text-indigo-300' : 'text-indigo-400'}`} />
        <p className="text-slate-300 text-sm font-medium">
          {isDragActive ? 'Drop to upload!' : 'Drag & drop or click to browse'}
        </p>
        <p className="text-slate-500 text-xs mt-1">.txt, .pdf, .docx — max 10MB</p>
      </div>

      <AnimatePresence>
        {file && (
          <motion.div
            initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className="flex items-center justify-between bg-slate-800/60 rounded-xl px-4 py-2.5 border border-slate-700"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <FileText size={16} className="text-indigo-400 shrink-0" />
              <span className="text-sm text-slate-300 truncate">{file.name}</span>
              <span className="text-xs text-slate-500 shrink-0">({(file.size / 1024).toFixed(1)} KB)</span>
            </div>
            <button onClick={() => setFile(null)} className="text-slate-500 hover:text-red-400">
              <X size={15} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {file && (
        <button
          onClick={submit}
          disabled={busy}
          className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 font-semibold text-white text-sm transition-all flex items-center justify-center gap-2"
        >
          {busy && <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />}
          {busy ? 'Uploading…' : buttonLabel}
        </button>
      )}
    </div>
  );
}

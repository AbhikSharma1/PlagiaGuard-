'use strict';

const fs   = require('fs');
const path = require('path');
const pdfParse = require('pdf-parse/lib/pdf-parse.js'); // avoid pdf-parse index.js debug mode
const mammoth  = require('mammoth');
const Document = require('../models/Document');
const {
  splitIntoChunks,
  splitIntoParagraphs,
  analyzeChunks,
  analyzeParagraphs,
  calcOverallScore,
  estimateAIContent,
  getEmbeddingsBatch,
  cosineSimilarity,
  hybridScore,
} = require('./similarityEngine');

// ─── Text extraction ──────────────────────────────────────────────────────────

async function extractText(filePath, mimetype) {
  if (mimetype === 'text/plain') {
    return fs.readFileSync(filePath, 'utf-8');
  }
  if (mimetype === 'application/pdf') {
    const buffer = fs.readFileSync(filePath);
    const data   = await pdfParse(buffer);
    return data.text;
  }
  if (mimetype.includes('wordprocessingml') || mimetype.includes('msword')) {
    const result = await mammoth.extractRawText({ path: filePath });
    return result.value;
  }
  throw new Error('Unsupported file type');
}

// ─── Build reference corpus (uses stored embeddings — no re-embedding) ────────

/** Expected embedding dimensionality for the current model */
const EMBEDDING_DIM = 384;

async function buildReferenceChunks(userId, excludeId) {
  const docs = await Document.find({
    userId,
    status: 'completed',
    _id: { $ne: excludeId },
  }).select('originalName chunks');

  const refs = [];
  docs.forEach(doc => {
    doc.chunks.forEach(chunk => {
      // Only use embeddings from the current model dimension.
      // Old Gemini-generated embeddings (3072-dim) are incompatible with
      // MiniLM 384-dim vectors — mixing them makes cosine similarity useless.
      if (chunk.embedding && chunk.embedding.length === EMBEDDING_DIM) {
        refs.push({ text: chunk.text, embedding: chunk.embedding, source: doc.originalName });
      }
    });
  });
  return refs;
}

/** Build paragraph-level reference corpus */
async function buildParagraphRefs(userId, excludeId) {
  const docs = await Document.find({
    userId,
    status: 'completed',
    _id: { $ne: excludeId },
  }).select('originalName paragraphChunks');

  const refs = [];
  docs.forEach(doc => {
    if (!doc.paragraphChunks) return;
    doc.paragraphChunks.forEach(chunk => {
      if (chunk.embedding && chunk.embedding.length === EMBEDDING_DIM) {
        refs.push({ text: chunk.text, embedding: chunk.embedding, source: doc.originalName });
      }
    });
  });
  return refs;
}

// ─── Upload & Analyze ────────────────────────────────────────────────────────

/**
 * Wait until no other document from this user is still processing
 * (max ~90s). Prevents the race where two uploads process concurrently
 * and one builds its reference corpus before the other's embeddings
 * are stored.
 */
async function waitForOtherProcessing(userId, selfId) {
  for (let i = 0; i < 45; i++) {
    const pending = await Document.countDocuments({
      userId,
      status: 'processing',
      _id: { $ne: selfId },
    });
    if (pending === 0) return;
    await new Promise(r => setTimeout(r, 2000));
  }
}

exports.uploadDocument = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'No file uploaded' });
    const { originalname, mimetype, path: filePath, filename } = req.file;

    const fullText = await extractText(filePath, mimetype);
    if (!fullText.trim()) return res.status(400).json({ message: 'Could not extract text from file' });

    const doc = await Document.create({
      userId:       req.user.id,
      filename,
      originalName: originalname,
      fileType:     mimetype,
      fullText,
      chunks:       [],
      status:       'processing',
    });

    // Async background processing — respond immediately
    (async () => {
      try {
        // Serialize per-user so reference corpora are complete
        await waitForOtherProcessing(req.user.id, doc._id);

        const rawChunks = splitIntoChunks(fullText);
        const refChunks = await buildReferenceChunks(req.user.id, doc._id);

        const analyzed     = await analyzeChunks(rawChunks, refChunks);
        const overallScore = calcOverallScore(analyzed);
        const aiContent    = estimateAIContent(fullText);

        // Paragraph analysis
        const rawParas    = splitIntoParagraphs(fullText);
        const paraRefs    = await buildParagraphRefs(req.user.id, doc._id);
        const analyzedParas = await analyzeChunks(rawParas, paraRefs);

        await Document.findByIdAndUpdate(doc._id, {
          chunks:          analyzed,
          paragraphChunks: analyzedParas,
          overallScore,
          aiContentScore:  aiContent.score,
          aiContentLabel:  aiContent.label,
          status:          'completed',
        });
      } catch (e) {
        console.error('AI processing error:', e.message);
        await Document.findByIdAndUpdate(doc._id, {
          status:       'failed',
          errorMessage: e.message,
        });
      }
    })();

    res.status(201).json({ message: 'File uploaded, AI analysis started', documentId: doc._id });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── Migration: re-embed documents that have old Gemini 3072-dim embeddings ──

exports.reEmbedLegacy = async (req, res) => {
  try {
    // Find all docs belonging to this user where the first chunk has non-384 dim
    const docs = await Document.find({
      userId: req.user.id,
      status: 'completed',
    }).select('_id originalName fullText chunks status');

    const legacy = docs.filter(d =>
      d.chunks.length > 0 && d.chunks[0].embedding && d.chunks[0].embedding.length !== 384
    );

    if (legacy.length === 0) {
      return res.json({ message: 'All documents already use the current model.', count: 0 });
    }

    res.json({
      message: `Re-embedding ${legacy.length} document(s) in background. Refresh in ~1 minute.`,
      count: legacy.length,
    });

    // Background: re-embed each doc sequentially
    (async () => {
      for (const doc of legacy) {
        try {
          await Document.findByIdAndUpdate(doc._id, { status: 'processing' });
          const rawChunks = splitIntoChunks(doc.fullText);
          const refChunks = await buildReferenceChunks(req.user.id, doc._id);
          const analyzed  = await analyzeChunks(rawChunks, refChunks);
          const overallScore = calcOverallScore(analyzed);
          const aiContent    = estimateAIContent(doc.fullText);
          const rawParas     = splitIntoParagraphs(doc.fullText);
          const paraRefs     = await buildParagraphRefs(req.user.id, doc._id);
          const analyzedParas = await analyzeChunks(rawParas, paraRefs);
          await Document.findByIdAndUpdate(doc._id, {
            chunks: analyzed, paragraphChunks: analyzedParas,
            overallScore, aiContentScore: aiContent.score,
            aiContentLabel: aiContent.label, status: 'completed',
          });
          console.log(`[Migrate] Re-embedded: ${doc.originalName}`);
        } catch (e) {
          console.error(`[Migrate] Failed ${doc.originalName}:`, e.message);
          await Document.findByIdAndUpdate(doc._id, { status: 'failed', errorMessage: e.message });
        }
      }
    })();
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.retryDocument = async (req, res) => {
  try {
    const doc = await Document.findOne({ _id: req.params.id, userId: req.user.id });
    if (!doc) return res.status(404).json({ message: 'Document not found' });
    if (doc.status !== 'failed') return res.status(400).json({ message: 'Only failed documents can be retried' });

    await Document.findByIdAndUpdate(doc._id, { status: 'processing', errorMessage: null });

    (async () => {
      try {
        const rawChunks = splitIntoChunks(doc.fullText);
        const refChunks = await buildReferenceChunks(req.user.id, doc._id);
        const analyzed  = await analyzeChunks(rawChunks, refChunks);
        const overallScore = calcOverallScore(analyzed);
        const aiContent    = estimateAIContent(doc.fullText);
        const rawParas     = splitIntoParagraphs(doc.fullText);
        const paraRefs     = await buildParagraphRefs(req.user.id, doc._id);
        const analyzedParas = await analyzeChunks(rawParas, paraRefs);

        await Document.findByIdAndUpdate(doc._id, {
          chunks:          analyzed,
          paragraphChunks: analyzedParas,
          overallScore,
          aiContentScore:  aiContent.score,
          aiContentLabel:  aiContent.label,
          status:          'completed',
        });
      } catch (e) {
        await Document.findByIdAndUpdate(doc._id, { status: 'failed', errorMessage: e.message });
      }
    })();

    res.json({ message: 'Retry started' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── CRUD ────────────────────────────────────────────────────────────────────

exports.getDocuments = async (req, res) => {
  try {
    const docs = await Document.find({ userId: req.user.id })
      .select('-fullText -chunks -paragraphChunks')
      .sort({ createdAt: -1 });
    res.json(docs);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getDocument = async (req, res) => {
  try {
    const doc = await Document.findOne({ _id: req.params.id, userId: req.user.id })
      .select('-chunks.embedding -paragraphChunks.embedding');
    if (!doc) return res.status(404).json({ message: 'Document not found' });
    res.json(doc);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.deleteDocument = async (req, res) => {
  try {
    const doc = await Document.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
    if (!doc) return res.status(404).json({ message: 'Document not found' });
    const filePath = path.join(__dirname, '../uploads', doc.filename);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    res.json({ message: 'Deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── Dashboard stats ──────────────────────────────────────────────────────────

exports.getDashboardStats = async (req, res) => {
  try {
    const userId = req.user.id;
    const [docs, processing, failed] = await Promise.all([
      Document.find({ userId, status: 'completed' })
        .select('overallScore aiContentScore originalName createdAt'),
      Document.countDocuments({ userId, status: 'processing' }),
      Document.countDocuments({ userId, status: 'failed' }),
    ]);

    const total         = docs.length;
    const avgSimilarity = total ? Math.round(docs.reduce((s, d) => s + d.overallScore, 0) / total) : 0;
    const avgAI         = total ? Math.round(docs.reduce((s, d) => s + (d.aiContentScore || 0), 0) / total) : 0;

    const distribution = { low: 0, medium: 0, high: 0 };
    docs.forEach(d => {
      if (d.overallScore < 40)      distribution.low++;
      else if (d.overallScore < 70) distribution.medium++;
      else                          distribution.high++;
    });

    // Monthly trend (last 6 months)
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    const trend = {};
    docs
      .filter(d => new Date(d.createdAt) >= sixMonthsAgo)
      .forEach(d => {
        const key = new Date(d.createdAt).toLocaleString('default', { month: 'short', year: '2-digit' });
        if (!trend[key]) trend[key] = { month: key, scans: 0, avgScore: 0, total: 0 };
        trend[key].scans++;
        trend[key].total += d.overallScore;
        trend[key].avgScore = Math.round(trend[key].total / trend[key].scans);
      });

    res.json({
      totalScans:       total,
      averageScore:     avgSimilarity,
      averageAIScore:   avgAI,
      processingCount:  processing,
      failedCount:      failed,
      distribution,
      trend:            Object.values(trend),
      recentScans:      docs.slice(0, 5),
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── Compare two documents ────────────────────────────────────────────────────

exports.compareDocuments = async (req, res) => {
  try {
    const { docAId, docBId } = req.body;
    if (!docAId || !docBId) return res.status(400).json({ message: 'Two document IDs required' });

    const [docA, docB] = await Promise.all([
      Document.findOne({ _id: docAId, userId: req.user.id }),
      Document.findOne({ _id: docBId, userId: req.user.id }),
    ]);
    if (!docA || !docB) return res.status(404).json({ message: 'One or both documents not found' });
    if (docA.status !== 'completed' || docB.status !== 'completed')
      return res.status(400).json({ message: 'Both documents must be fully analyzed' });

    // Build refs from docB's stored embeddings (384-dim only — old Gemini
    // 3072-dim vectors are incompatible with the local MiniLM model)
    const refChunks = docB.chunks
      .filter(c => c.embedding && c.embedding.length === 384)
      .map(c => ({ text: c.text, embedding: c.embedding, source: docB.originalName }));

    const rawChunks  = splitIntoChunks(docA.fullText);
    const analyzed   = await analyzeChunks(rawChunks, refChunks);
    const overallScore = calcOverallScore(analyzed);

    // Paragraph comparison
    const paraRefsB  = (docB.paragraphChunks || [])
      .filter(c => c.embedding && c.embedding.length === 384)
      .map(c => ({ text: c.text, embedding: c.embedding, source: docB.originalName }));
    const rawParasA  = splitIntoParagraphs(docA.fullText);
    const analyzedParas = await analyzeChunks(rawParasA, paraRefsB.length ? paraRefsB : refChunks);

    // Persist comparison to history
    await require('../models/ComparisonHistory').create({
      userId:       req.user.id,
      docAId:       docA._id,
      docBId:       docB._id,
      docAName:     docA.originalName,
      docBName:     docB.originalName,
      overallScore,
    });

    res.json({
      docA:         { id: docA._id, name: docA.originalName },
      docB:         { id: docB._id, name: docB.originalName },
      overallScore,
      chunks:       analyzed.map(({ text, index, matchType, similarityScore, matchedText }) =>
                      ({ text, index, matchType, similarityScore, matchedText })),
      paragraphs:   analyzedParas.map(({ text, index, matchType, similarityScore, matchedText }) =>
                      ({ text, index, matchType, similarityScore, matchedText })),
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── Comparison history ───────────────────────────────────────────────────────

exports.getComparisonHistory = async (req, res) => {
  try {
    const history = await require('../models/ComparisonHistory')
      .find({ userId: req.user.id })
      .sort({ createdAt: -1 })
      .limit(50);
    res.json(history);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── Batch analysis ──────────────────────────────────────────────────────────

exports.batchAnalyze = async (req, res) => {
  try {
    const { documentIds } = req.body;
    if (!Array.isArray(documentIds) || documentIds.length < 2)
      return res.status(400).json({ message: 'Provide at least 2 document IDs' });
    if (documentIds.length > 10)
      return res.status(400).json({ message: 'Batch limited to 10 documents at a time' });

    const docs = await Document.find({
      _id:    { $in: documentIds },
      userId: req.user.id,
      status: 'completed',
    }).select('originalName chunks fullText');

    if (docs.length < 2) return res.status(400).json({ message: 'Not enough completed documents found' });

    // Build pairwise similarity matrix
    const matrix = [];
    for (let i = 0; i < docs.length; i++) {
      for (let j = i + 1; j < docs.length; j++) {
        const refChunks  = docs[j].chunks
          .filter(c => c.embedding && c.embedding.length === 384)
          .map(c => ({ text: c.text, embedding: c.embedding, source: docs[j].originalName }));

        const rawChunks  = splitIntoChunks(docs[i].fullText);
        const analyzed   = await analyzeChunks(rawChunks, refChunks);
        const score      = calcOverallScore(analyzed);
        matrix.push({ docA: docs[i].originalName, docB: docs[j].originalName, score,
          docAId: docs[i]._id, docBId: docs[j]._id });
      }
    }

    res.json({ pairs: matrix, documentCount: docs.length });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

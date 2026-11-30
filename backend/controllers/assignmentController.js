'use strict';

const { v4: uuidv4 } = require('uuid');
const Assignment = require('../models/Assignment');
const Document   = require('../models/Document');
const User       = require('../models/User');
const {
  splitIntoChunks,
  splitIntoParagraphs,
  analyzeChunks,
  calcOverallScore,
  estimateAIContent,
} = require('./similarityEngine');

const pdfParse = require('pdf-parse/lib/pdf-parse.js');
const mammoth  = require('mammoth');
const fs       = require('fs');

async function extractText(filePath, mimetype) {
  if (mimetype === 'text/plain') return fs.readFileSync(filePath, 'utf-8');
  if (mimetype === 'application/pdf') {
    const data = await pdfParse(fs.readFileSync(filePath));
    return data.text;
  }
  if (mimetype.includes('wordprocessingml') || mimetype.includes('msword')) {
    const r = await mammoth.extractRawText({ path: filePath });
    return r.value;
  }
  throw new Error('Unsupported file type');
}

function makeJoinCode() {
  return uuidv4().replace(/-/g, '').slice(0, 8).toUpperCase();
}

function isEnrolled(assignment, userId) {
  return assignment.students.some(studentId => String(studentId) === String(userId));
}

// ─── Teacher: Create assignment ───────────────────────────────────────────────

exports.createAssignment = async (req, res) => {
  try {
    const { title, description, dueDate } = req.body;
    if (!title) return res.status(400).json({ message: 'Title is required' });

    // Ensure unique join code
    let joinCode, exists = true;
    while (exists) {
      joinCode = makeJoinCode();
      exists = await Assignment.exists({ joinCode });
    }

    const assignment = await Assignment.create({
      teacherId: req.user.id,
      title,
      description: description || '',
      dueDate:     dueDate || null,
      joinCode,
    });

    res.status(201).json(assignment);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── Teacher: Analytics aggregation ──────────────────────────────────────────

exports.teacherAnalytics = async (req, res) => {
  try {
    const assignments = await Assignment.find({ teacherId: req.user.id }).select('_id title createdAt');
    const ids = assignments.map(a => a._id);

    const submissions = await Document.find({
      assignmentId: { $in: ids },
      docKind: 'submission',
      status: 'completed',
    })
      .select('overallScore aiContentScore assignmentId originalName createdAt')
      .populate('assignmentId', 'title')
      .populate('userId', 'name email')
      .sort({ createdAt: -1 });

    const totalSubs     = submissions.length;
    const avgSimilarity = totalSubs
      ? Math.round(submissions.reduce((s, d) => s + d.overallScore, 0) / totalSubs) : 0;
    const avgAI = totalSubs
      ? Math.round(submissions.reduce((s, d) => s + (d.aiContentScore || 0), 0) / totalSubs) : 0;

    // Per-assignment stats
    const byAssignment = {};
    submissions.forEach(s => {
      const key = s.assignmentId?.title || 'Unknown';
      if (!byAssignment[key]) byAssignment[key] = { title: key, submissions: 0, totalScore: 0 };
      byAssignment[key].submissions++;
      byAssignment[key].totalScore += s.overallScore;
    });
    const perAssignment = Object.values(byAssignment).map(a => ({
      ...a,
      avgScore: a.submissions ? Math.round(a.totalScore / a.submissions) : 0,
    }));

    // Distribution buckets
    const distribution = { low: 0, medium: 0, high: 0 };
    submissions.forEach(s => {
      if (s.overallScore < 40) distribution.low++;
      else if (s.overallScore < 70) distribution.medium++;
      else distribution.high++;
    });

    // Monthly trend
    const trend = {};
    submissions.forEach(s => {
      const key = new Date(s.createdAt).toLocaleString('default', { month: 'short', year: '2-digit' });
      if (!trend[key]) trend[key] = { month: key, count: 0, totalScore: 0 };
      trend[key].count++;
      trend[key].totalScore += s.overallScore;
    });

    res.json({
      assignmentCount:   assignments.length,
      totalSubmissions: totalSubs,
      avgSimilarity,
      avgAIScore:       avgAI,
      perAssignment,
      distribution,
      trend: Object.values(trend).map(t => ({
        month: t.month, submissions: t.count,
        avgScore: t.count ? Math.round(t.totalScore / t.count) : 0,
      })),
      recentSubmissions: submissions.slice(0, 10).map(s => ({
        id: s._id, name: s.originalName, student: s.userId?.name || 'Unknown',
        assignment: s.assignmentId?.title || '—',
        score: s.overallScore, aiScore: s.aiContentScore || 0,
        createdAt: s.createdAt,
      })),
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── Teacher: List own assignments ────────────────────────────────────────────

exports.getMyAssignments = async (req, res) => {
  try {
    const assignments = await Assignment.find({ teacherId: req.user.id })
      .sort({ createdAt: -1 });
    res.json(assignments);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── Teacher: Get one assignment with submissions ─────────────────────────────

exports.getAssignment = async (req, res) => {
  try {
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) return res.status(404).json({ message: 'Assignment not found' });

    const isOwner = String(assignment.teacherId) === String(req.user.id);
    const isAdmin = req.user.role === 'admin';
    const isStudent = !isOwner && !isAdmin && isEnrolled(assignment, req.user.id);
    if (!isOwner && !isAdmin && !isStudent) return res.status(403).json({ message: 'Forbidden' });

    if (!isStudent) {
      await assignment.populate('students', 'name email');
      await assignment.populate('referenceDocIds', 'originalName status');
    }

    const submissionQuery = {
      assignmentId: assignment._id,
      docKind: 'submission',
    };
    if (isStudent) submissionQuery.userId = req.user.id;

    const submissions = await Document.find(submissionQuery)
      .populate('userId', 'name email')
      .select('-fullText -chunks.embedding -paragraphChunks.embedding')
      .sort({ createdAt: -1 });

    res.json({ assignment, submissions });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── Teacher: Update assignment ───────────────────────────────────────────────

exports.updateAssignment = async (req, res) => {
  try {
    const assignment = await Assignment.findOne({ _id: req.params.id, teacherId: req.user.id });
    if (!assignment) return res.status(404).json({ message: 'Not found or not yours' });

    const { title, description, dueDate, isArchived } = req.body;
    if (title !== undefined)       assignment.title       = title;
    if (description !== undefined) assignment.description = description;
    if (dueDate !== undefined)     assignment.dueDate     = dueDate;
    if (isArchived !== undefined)  assignment.isArchived  = isArchived;
    await assignment.save();
    res.json(assignment);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── Teacher: Delete assignment ───────────────────────────────────────────────

exports.deleteAssignment = async (req, res) => {
  try {
    const assignment = await Assignment.findOneAndDelete({
      _id: req.params.id,
      teacherId: req.user.id,
    });
    if (!assignment) return res.status(404).json({ message: 'Not found or not yours' });
    res.json({ message: 'Deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── Teacher: Upload reference document to an assignment ─────────────────────

exports.uploadReference = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'No file uploaded' });
    const assignment = await Assignment.findOne({ _id: req.params.id, teacherId: req.user.id });
    if (!assignment) return res.status(404).json({ message: 'Assignment not found or not yours' });

    const { originalname, mimetype, path: filePath, filename } = req.file;
    const fullText = await extractText(filePath, mimetype);
    if (!fullText.trim()) return res.status(400).json({ message: 'Could not extract text' });

    const doc = await Document.create({
      userId: req.user.id,
      filename, originalName: originalname, fileType: mimetype, fullText,
      chunks: [], status: 'processing', docKind: 'reference',
      assignmentId: assignment._id,
    });

    assignment.referenceDocIds.push(doc._id);
    await assignment.save();

    // Background: embed reference doc chunks so submissions can compare against it
    (async () => {
      try {
        const { analyzeChunks: analyze, splitIntoChunks: split } = require('./similarityEngine');
        const rawChunks = split(fullText);
        // No refs for a reference doc — we just want embeddings stored
        const analyzed = await analyze(rawChunks, []);
        await Document.findByIdAndUpdate(doc._id, {
          chunks: analyzed, status: 'completed',
          overallScore: 0, aiContentScore: 0, aiContentLabel: 'Reference document',
        });
      } catch (e) {
        await Document.findByIdAndUpdate(doc._id, { status: 'failed', errorMessage: e.message });
      }
    })();

    res.status(201).json({ message: 'Reference document added', documentId: doc._id });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── Teacher: Batch check all submissions for an assignment ──────────────────

exports.batchCheckAssignment = async (req, res) => {
  try {
    const assignment = await Assignment.findOne({ _id: req.params.id, teacherId: req.user.id });
    if (!assignment) return res.status(404).json({ message: 'Assignment not found or not yours' });

    const submissions = await Document.find({
      assignmentId: assignment._id,
      docKind: 'submission',
      status: 'completed',
    }).select('originalName chunks fullText').populate('userId', 'name email');

    if (submissions.length < 2)
      return res.status(400).json({ message: 'Need at least 2 submissions to batch check' });

    // Build pairwise matrix
    const matrix = [];
    for (let i = 0; i < submissions.length; i++) {
      for (let j = i + 1; j < submissions.length; j++) {
        const refChunks = submissions[j].chunks
          .filter(c => c.embedding && c.embedding.length === 384)
          .map(c => ({ text: c.text, embedding: c.embedding, source: submissions[j].originalName }));
        const rawChunks = splitIntoChunks(submissions[i].fullText);
        const analyzed  = await analyzeChunks(rawChunks, refChunks);
        const score     = calcOverallScore(analyzed);
        matrix.push({
          studentA:  submissions[i].userId?.name || submissions[i].originalName,
          studentB:  submissions[j].userId?.name || submissions[j].originalName,
          docAName:  submissions[i].originalName,
          docBName:  submissions[j].originalName,
          score,
        });
      }
    }

    res.json({ pairs: matrix, submissionCount: submissions.length });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── Student: Join assignment by code ────────────────────────────────────────

exports.joinAssignment = async (req, res) => {
  try {
    const { joinCode } = req.body;
    if (!joinCode) return res.status(400).json({ message: 'Join code required' });

    const assignment = await Assignment.findOne({ joinCode: joinCode.toUpperCase() });
    if (!assignment) return res.status(404).json({ message: 'Invalid join code' });
    if (assignment.isArchived) return res.status(400).json({ message: 'This assignment is archived' });

    if (!isEnrolled(assignment, req.user.id)) {
      assignment.students.push(req.user.id);
      await assignment.save();
    }

    res.json({ message: 'Joined successfully', assignment });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── Student: List joined assignments ────────────────────────────────────────

exports.getJoinedAssignments = async (req, res) => {
  try {
    const assignments = await Assignment.find({ students: req.user.id, isArchived: false })
      .populate('teacherId', 'name')
      .sort({ createdAt: -1 });
    res.json(assignments);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── Student: Submit document to an assignment ────────────────────────────────

exports.submitToAssignment = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'No file uploaded' });
    const assignment = await Assignment.findById(req.params.id)
      .populate('referenceDocIds');
    if (!assignment) return res.status(404).json({ message: 'Assignment not found' });
    if (!isEnrolled(assignment, req.user.id))
      return res.status(403).json({ message: 'You are not enrolled in this assignment' });

    const { originalname, mimetype, path: filePath, filename } = req.file;
    const fullText = await extractText(filePath, mimetype);
    if (!fullText.trim()) return res.status(400).json({ message: 'Could not extract text' });

    const doc = await Document.create({
      userId: req.user.id,
      filename, originalName: originalname, fileType: mimetype, fullText,
      chunks: [], status: 'processing', docKind: 'submission',
      assignmentId: assignment._id,
    });

    (async () => {
      try {
        const rawChunks = splitIntoChunks(fullText);

        // Build refs from assignment reference documents + other student submissions
        const refDocs = await Document.find({
          assignmentId: assignment._id,
          status: 'completed',
          _id: { $ne: doc._id },
        }).select('originalName chunks');

        const refChunks = [];
        refDocs.forEach(d => {
          d.chunks.forEach(c => {
            if (c.embedding && c.embedding.length === 384)
              refChunks.push({ text: c.text, embedding: c.embedding, source: d.originalName });
          });
        });

        const analyzed   = await analyzeChunks(rawChunks, refChunks);
        const overallScore = calcOverallScore(analyzed);
        const aiContent  = estimateAIContent(fullText);
        const rawParas   = splitIntoParagraphs(fullText);
        const analyzedParas = await analyzeChunks(rawParas, refChunks);

        await Document.findByIdAndUpdate(doc._id, {
          chunks: analyzed, paragraphChunks: analyzedParas,
          overallScore, aiContentScore: aiContent.score,
          aiContentLabel: aiContent.label, status: 'completed',
        });
      } catch (e) {
        await Document.findByIdAndUpdate(doc._id, { status: 'failed', errorMessage: e.message });
      }
    })();

    res.status(201).json({ message: 'Submission uploaded, analysis started', documentId: doc._id });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── Student: List my submissions ────────────────────────────────────────────

exports.getMySubmissions = async (req, res) => {
  try {
    const submissions = await Document.find({
      userId:  req.user.id,
      docKind: 'submission',
    })
      .select('-fullText -chunks -paragraphChunks')
      .sort({ createdAt: -1 })
      .populate('assignmentId', 'title');
    res.json(submissions);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

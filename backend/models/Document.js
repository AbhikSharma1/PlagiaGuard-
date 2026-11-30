const mongoose = require('mongoose');

const chunkSchema = new mongoose.Schema({
  text:            String,
  index:           Number,
  matchType:       { type: String, enum: ['exact', 'paraphrase', 'original'], default: 'original' },
  similarityScore: { type: Number, default: 0 },
  matchedSource:   { type: String, default: null },
  matchedText:     { type: String, default: null },
  embedding:       { type: [Number], default: [] },
});

const documentSchema = new mongoose.Schema({
  userId:          { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  filename:        { type: String, required: true },
  originalName:    { type: String, required: true },
  fileType:        { type: String, required: true },
  fullText:        { type: String, required: true },
  chunks:          [chunkSchema],
  // NEW: paragraph-level analysis chunks (same shape)
  paragraphChunks: [chunkSchema],
  overallScore:    { type: Number, default: 0 },
  aiContentScore:  { type: Number, default: 0 },
  aiContentLabel:  { type: String, default: 'Not analyzed' },
  status:          { type: String, enum: ['processing', 'completed', 'failed'], default: 'processing', index: true },
  errorMessage:    { type: String, default: null },
  // NEW: assignment context
  assignmentId:    { type: mongoose.Schema.Types.ObjectId, ref: 'Assignment', default: null, index: true },
  docKind:         { type: String, enum: ['personal', 'reference', 'submission'], default: 'personal', index: true },
}, { timestamps: true });

// Compound index for fast user+status queries
documentSchema.index({ userId: 1, status: 1 });
documentSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('Document', documentSchema);

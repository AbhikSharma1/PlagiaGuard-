'use strict';
const mongoose = require('mongoose');

const comparisonHistorySchema = new mongoose.Schema({
  userId:       { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  docAId:       { type: mongoose.Schema.Types.ObjectId, ref: 'Document' },
  docBId:       { type: mongoose.Schema.Types.ObjectId, ref: 'Document' },
  docAName:     String,
  docBName:     String,
  overallScore: { type: Number, default: 0 },
}, { timestamps: true });

comparisonHistorySchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('ComparisonHistory', comparisonHistorySchema);

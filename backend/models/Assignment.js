'use strict';
const mongoose = require('mongoose');

const assignmentSchema = new mongoose.Schema({
  teacherId:   { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title:       { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  dueDate:     { type: Date, default: null },
  joinCode:    { type: String, required: true, unique: true, uppercase: true, index: true },
  students:    [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  // Documents flagged as reference corpus for this assignment
  referenceDocIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Document' }],
  isArchived: { type: Boolean, default: false },
}, { timestamps: true });

module.exports = mongoose.model('Assignment', assignmentSchema);

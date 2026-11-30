'use strict';

const express = require('express');
const router  = express.Router();
const auth    = require('../middleware/auth');
const { requireRole } = require('../middleware/auth');
const { handleUpload } = require('../middleware/upload');
const c = require('../controllers/assignmentController');

// ── Teacher routes ────────────────────────────────────────────────────────────
router.get('/analytics',            auth, requireRole('teacher', 'admin'), c.teacherAnalytics);
router.post('/',                    auth, requireRole('teacher', 'admin'), c.createAssignment);
router.get('/mine',                 auth, requireRole('teacher', 'admin'), c.getMyAssignments);
router.get('/:id',                  auth, c.getAssignment);               // teacher + admin
router.patch('/:id',                auth, requireRole('teacher', 'admin'), c.updateAssignment);
router.delete('/:id',               auth, requireRole('teacher', 'admin'), c.deleteAssignment);
router.post('/:id/reference',       auth, requireRole('teacher', 'admin'), handleUpload, c.uploadReference);
router.post('/:id/batch-check',     auth, requireRole('teacher', 'admin'), c.batchCheckAssignment);

// ── Student routes ────────────────────────────────────────────────────────────
router.post('/join',                auth, requireRole('student'), c.joinAssignment);
router.get('/joined/list',          auth, requireRole('student'), c.getJoinedAssignments);
router.post('/:id/submit',          auth, requireRole('student'), handleUpload, c.submitToAssignment);
router.get('/submissions/mine',     auth, requireRole('student'), c.getMySubmissions);

module.exports = router;

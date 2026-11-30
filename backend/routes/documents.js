'use strict';

const express = require('express');
const router  = express.Router();
const auth    = require('../middleware/auth');
const { handleUpload } = require('../middleware/upload');
const {
  uploadDocument, getDocuments, getDocument,
  deleteDocument, getDashboardStats,
  compareDocuments, batchAnalyze,
  retryDocument, getComparisonHistory, reEmbedLegacy,
} = require('../controllers/documentController');

router.get('/stats',         auth, getDashboardStats);
router.get('/history',       auth, getComparisonHistory);
router.post('/upload',       auth, handleUpload, uploadDocument);
router.post('/compare',      auth, compareDocuments);
router.post('/batch',        auth, batchAnalyze);
router.post('/re-embed',     auth, reEmbedLegacy);       // migrate old Gemini embeddings
router.get('/',              auth, getDocuments);
router.get('/:id',           auth, getDocument);
router.delete('/:id',        auth, deleteDocument);
router.post('/:id/retry',    auth, retryDocument);

module.exports = router;

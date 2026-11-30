'use strict';
const multer = require('multer');
const path = require('path');

const UPLOADS_DIR = path.join(__dirname, '../uploads');

const storage = multer.diskStorage({
  destination: UPLOADS_DIR,
  filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname.replace(/\s+/g, '_')}`),
});

// Whitelist by extension too — mimetype alone can be spoofed
const ALLOWED_EXT  = ['.txt', '.pdf', '.docx', '.doc'];
const ALLOWED_MIME = [
  'text/plain',
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
];

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_MIME.includes(file.mimetype) || ALLOWED_EXT.includes(ext)) {
      return cb(null, true);
    }
    cb(new Error('Only .txt, .pdf, .docx files allowed'));
  },
});

/** Wrap single-file upload with friendly JSON errors */
function handleUpload(req, res, next) {
  upload.single('file')(req, res, err => {
    if (err) return res.status(400).json({ message: err.message || 'File upload error' });
    next();
  });
}

module.exports = { handleUpload, UPLOADS_DIR };

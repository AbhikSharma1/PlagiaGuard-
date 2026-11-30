const express = require('express');
const router = express.Router();
const {
  register, login, getMe,
  adminGetUsers, adminToggleUser, adminUpdateRole, adminAnalytics,
} = require('../controllers/authController');
const auth = require('../middleware/auth');
const { requireRole } = require('../middleware/auth');

router.post('/register', register);
router.post('/login', login);
router.get('/me', auth, getMe);

// Admin-only routes
router.get('/admin/users', auth, requireRole('admin'), adminGetUsers);
router.patch('/admin/users/:id/toggle', auth, requireRole('admin'), adminToggleUser);
router.patch('/admin/users/:id/role', auth, requireRole('admin'), adminUpdateRole);
router.get('/admin/analytics', auth, requireRole('admin'), adminAnalytics);

module.exports = router;

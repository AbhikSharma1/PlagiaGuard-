const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Document = require('../models/Document');

const signToken = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '7d' });

const safeUser = (u) => ({ id: u._id, name: u.name, email: u.email, role: u.role, institution: u.institution });

exports.register = async (req, res) => {
  try {
    const { name, email, password, role, institution } = req.body;
    if (!name || !email || !password) return res.status(400).json({ message: 'All fields required' });
    if (await User.findOne({ email })) return res.status(400).json({ message: 'Email already exists' });
    const hashed = await bcrypt.hash(password, 12);
    // Only allow admin role if explicitly set by another admin (not via public register)
    const safeRole = ['student', 'teacher'].includes(role) ? role : 'student';
    const user = await User.create({ name, email, password: hashed, role: safeRole, institution: institution || '' });
    res.status(201).json({ token: signToken(user._id), user: safeUser(user) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user || !(await bcrypt.compare(password, user.password)))
      return res.status(401).json({ message: 'Invalid credentials' });
    if (!user.isActive) return res.status(403).json({ message: 'Account deactivated' });
    res.json({ token: signToken(user._id), user: safeUser(user) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── Admin: List all users ────────────────────────────────────────────────────

exports.adminGetUsers = async (req, res) => {
  try {
    const users = await User.find().select('-password').sort({ createdAt: -1 });
    res.json(users);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── Admin: Toggle user active status ────────────────────────────────────────

exports.adminToggleUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    user.isActive = !user.isActive;
    await user.save();
    res.json({ message: `User ${user.isActive ? 'activated' : 'deactivated'}`, isActive: user.isActive });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── Admin: Update user role ──────────────────────────────────────────────────

exports.adminUpdateRole = async (req, res) => {
  try {
    const { role } = req.body;
    if (!['student', 'teacher', 'admin'].includes(role))
      return res.status(400).json({ message: 'Invalid role' });
    const user = await User.findByIdAndUpdate(req.params.id, { role }, { new: true }).select('-password');
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── Admin: System analytics ──────────────────────────────────────────────────

exports.adminAnalytics = async (req, res) => {
  try {
    const [totalUsers, totalDocs, completedDocs, processingDocs, failedDocs] = await Promise.all([
      User.countDocuments(),
      Document.countDocuments(),
      Document.countDocuments({ status: 'completed' }),
      Document.countDocuments({ status: 'processing' }),
      Document.countDocuments({ status: 'failed' }),
    ]);

    const roleBreakdown = await User.aggregate([
      { $group: { _id: '$role', count: { $sum: 1 } } },
    ]);

    const recentActivity = await Document.find({ status: 'completed' })
      .sort({ createdAt: -1 })
      .limit(10)
      .populate('userId', 'name email role')
      .select('originalName overallScore aiContentScore createdAt userId');

    const avgScore = completedDocs > 0
      ? (await Document.aggregate([
          { $match: { status: 'completed' } },
          { $group: { _id: null, avg: { $avg: '$overallScore' } } },
        ]))[0]?.avg?.toFixed(1) || 0
      : 0;

    res.json({
      totalUsers, totalDocs, completedDocs, processingDocs, failedDocs,
      avgSimilarityScore: Number(avgScore),
      roleBreakdown: roleBreakdown.reduce((acc, r) => { acc[r._id] = r.count; return acc; }, {}),
      recentActivity,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

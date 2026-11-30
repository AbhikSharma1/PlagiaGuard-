/**
 * Seed / create the first ADMIN account.
 *
 * Usage:
 *   npm run seed:admin                                  → create with generated password if needed
 *   npm run seed:admin -- admin@college.edu secret      → email + password as args
 *   ADMIN_EMAIL=... ADMIN_PASSWORD=... node scripts/seedAdmin.js
 *
 * Safe to re-run: promotes the user without resetting an existing password.
 */
require('dotenv').config();
const crypto = require('crypto');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');

async function main() {
  const email = process.argv[2] || process.env.ADMIN_EMAIL || 'admin@plagiaguard.com';
  const suppliedPassword = process.argv[3] || process.env.ADMIN_PASSWORD;
  const password = suppliedPassword || crypto.randomBytes(24).toString('base64url');
  const name     = process.env.ADMIN_NAME || 'System Administrator';

  console.log('Connecting to MongoDB…');
  await mongoose.connect(process.env.MONGO_URI);

  const existing = await User.findOne({ email: email.toLowerCase() });

  if (existing) {
    existing.role     = 'admin';
    existing.isActive = true;
    if (suppliedPassword) existing.password = await bcrypt.hash(suppliedPassword, 12);
    await existing.save();
    console.log(`✔ Existing user promoted to ADMIN: ${email}`);
    if (!suppliedPassword) console.log('  Existing password was left unchanged.');
  } else {
    await User.create({
      name,
      email: email.toLowerCase(),
      password: await bcrypt.hash(password, 12),
      role: 'admin',
      institution: 'PlagiaGuard',
      isActive: true,
    });
    console.log(`✔ Admin account created: ${email}`);
    if (!suppliedPassword) console.log(`  Generated one-time password: ${password}`);
  }

  if (suppliedPassword) console.log('  Password was provided via command line or ADMIN_PASSWORD.');
  console.log('  Set ADMIN_PASSWORD to explicitly create or reset the admin password.');
  await mongoose.disconnect();
  process.exit(0);
}

main().catch(e => { console.error('Seeding failed:', e.message); process.exit(1); });

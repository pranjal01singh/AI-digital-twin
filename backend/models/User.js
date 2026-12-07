const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  googleId: { type: String, unique: true, sparse: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  name: { type: String },
  passwordHash: { type: String },
  emailVerified: { type: Boolean, default: false },
  emailOtp: {
    hash: { type: String },
    expiresAt: { type: Date }
  },
  tokens: {
    access_token: { type: String },
    refresh_token: { type: String },
    scope: { type: String },
    token_type: { type: String },
    expiry_date: { type: Number }
  },
  preferences: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  lastLoginAt: { type: Date, default: Date.now },
  isCurrentActive: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('User', userSchema);

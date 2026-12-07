const mongoose = require('mongoose');

const actionHistorySchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  gmailMessageId: { type: String, required: true }, // duplicate check ke liye
  subject: { type: String },
  from: { type: String },
  snippet: { type: String },
  category: { type: String },
  summary: { type: String },
  suggestedAction: { type: String },
  confidence: { type: Number },
  requiresApproval: { type: Boolean, default: false },
  status: {
    type: String,
    enum: ['processing', 'processing_failed', 'pending_approval', 'auto_completed', 'approved', 'rejected'],
    default: 'auto_completed'
  },
  meetingDate: { type: String },
  meetingTime: { type: String },
  meetingDurationMinutes: { type: Number },
  meetLink: { type: String },
  meetingReminderSent: { type: Boolean, default: false },
  error: { type: String },
  createdAt: { type: Date, default: Date.now }
});

// Ek user ke liye same email dobara na process ho, isliye compound unique index
actionHistorySchema.index({ userId: 1, gmailMessageId: 1 }, { unique: true });

module.exports = mongoose.model('ActionHistory', actionHistorySchema);

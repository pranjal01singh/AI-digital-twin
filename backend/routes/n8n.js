/**
 * n8n Webhook Routes
 * 
 * These endpoints are called by n8n workflows using a shared secret key.
 * They do NOT require JWT auth — instead they verify N8N_WEBHOOK_SECRET.
 * 
 * Available webhooks:
 *   POST /n8n/triage          — Run triage cycle for all connected users
 *   POST /n8n/triage/:userId  — Run triage for a single specific user
 *   GET  /n8n/status          — Health check / status snapshot
 */

const express = require('express');
const User = require('../models/User');
const ActionHistory = require('../models/ActionHistory');
const { triageUserEmails, readPositiveInt } = require('../services/triageService');
const router = express.Router();

// ──────────────────────────────────────────────
// Middleware: verify N8N_WEBHOOK_SECRET header
// ──────────────────────────────────────────────
function verifyWebhookSecret(req, res, next) {
  const expectedSecret = process.env.N8N_WEBHOOK_SECRET;
  if (!expectedSecret) {
    return res.status(500).json({ error: 'N8N_WEBHOOK_SECRET not configured on server.' });
  }

  // Accept secret in header OR query param (n8n can send either)
  const incoming =
    req.headers['x-n8n-secret'] ||
    req.headers['x-webhook-secret'] ||
    req.query.secret;

  if (!incoming || incoming !== expectedSecret) {
    console.warn('[n8n] Unauthorized webhook attempt from', req.ip);
    return res.status(401).json({ error: 'Invalid or missing webhook secret.' });
  }

  next();
}

// ──────────────────────────────────────────────
// Core triage logic — runs for ONE user
// Returns { processed, skipped, errors, results }
// ──────────────────────────────────────────────
async function triageUser(user, maxEmails = 5) {
  const result = { userId: user._id, email: user.email, processed: 0, skipped: 0, errors: [], results: [] };

  try {
    const outcome = await triageUserEmails(user, {
      maxEmails: readPositiveInt(maxEmails, 5)
    });

    result.processed = outcome.results.length;
    result.skipped = outcome.skipped;
    result.errors = outcome.errors.map((e) => ({
      step: e.step || 'message',
      messageId: e.messageId,
      message: e.message || e.error
    }));
    result.results = outcome.results.map((r) => ({
      messageId: r.messageId,
      subject: r.subject,
      category: r.analysis?.category,
      action: r.analysis?.suggested_action,
      confidence: r.analysis?.confidence,
      status: r.status,
      meetLink: r.meetLink || null
    }));
  } catch (err) {
    console.error(`[n8n] Error triaging ${user.email}:`, err.message);
    result.errors.push({ step: 'gmail_list', message: err.message });
  }

  return result;
}

// ──────────────────────────────────────────────
// GET /n8n/status — Health check
// n8n can call this to verify the backend is alive
// ──────────────────────────────────────────────
router.get('/status', verifyWebhookSecret, async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const connectedUsers = await User.countDocuments({ 'tokens.access_token': { $exists: true } });
    const totalTriaged = await ActionHistory.countDocuments();
    const pendingApprovals = await ActionHistory.countDocuments({ status: 'pending_approval' });

    res.json({
      ok: true,
      timestamp: new Date().toISOString(),
      stats: { totalUsers, connectedUsers, totalTriaged, pendingApprovals }
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ──────────────────────────────────────────────
// Helper: triage all users who have Google connected
// Used by both POST /n8n/triage AND server startup auto-fetch
// ──────────────────────────────────────────────
async function triageAllUsers(maxEmails = 5) {
  const startedAt = Date.now();
  const emailsLimit = parseInt(maxEmails) || parseInt(process.env.EMAILS_PER_CYCLE) || 5;

  const users = await User.find({
    'tokens.access_token': { $exists: true }
  });

  if (users.length === 0) {
    return {
      ok: true,
      message: 'No connected users found. Have users connect their Google accounts first.',
      usersProcessed: 0,
      totalProcessed: 0,
      results: []
    };
  }

  const userResults = [];
  for (const user of users) {
    console.log(`[Auto-Triage] Triaging inbox for ${user.email}...`);
    const r = await triageUser(user, emailsLimit);
    userResults.push(r);
  }

  const totalProcessed = userResults.reduce((sum, r) => sum + r.processed, 0);
  const totalSkipped   = userResults.reduce((sum, r) => sum + r.skipped, 0);
  const totalErrors    = userResults.reduce((sum, r) => sum + r.errors.length, 0);

  console.log(`[Auto-Triage] Triage complete. Processed=${totalProcessed} Skipped=${totalSkipped} Errors=${totalErrors} in ${Date.now()-startedAt}ms`);

  return {
    ok: true,
    triggeredAt: new Date().toISOString(),
    durationMs: Date.now() - startedAt,
    usersProcessed: users.length,
    totalProcessed,
    totalSkipped,
    totalErrors,
    results: userResults
  };
}

// ──────────────────────────────────────────────
// GET /n8n/active-user — Get the currently active logged-in user
// ──────────────────────────────────────────────
router.get('/active-user', verifyWebhookSecret, async (req, res) => {
  try {
    const user = await User.findOne({
      isCurrentActive: true,
      'tokens.access_token': { $exists: true, $ne: null }
    }, { _id: 1, email: 1, name: 1, createdAt: 1 }).lean();

    if (!user) {
      return res.status(404).json({ ok: false, error: 'No active logged-in user found with Google connected' });
    }

    res.json({
      ok: true,
      user: {
        userId: user._id.toString(),
        email: user.email,
        name: user.name || user.email.split('@')[0],
        triageUrl: `http://localhost:5000/n8n/triage/${user._id.toString()}`
      }
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ──────────────────────────────────────────────
// POST /n8n/triage — Triage USER-SPECIFIC inbox
// By default triages the currently ACTIVE logged-in user!
// Pass { email } or { userId } to target specific user
// Pass ?all=true to triage all connected users
// ──────────────────────────────────────────────
router.post('/triage', verifyWebhookSecret, async (req, res) => {
  const maxEmails = parseInt(req.body?.maxEmails) || parseInt(process.env.EMAILS_PER_CYCLE) || 5;
  const targetEmail = req.body?.email || req.query?.email;
  const targetUserId = req.body?.userId || req.query?.userId;

  // 1. If a specific user is requested
  if (targetUserId || targetEmail) {
    try {
      const query = targetUserId ? { _id: targetUserId } : { email: String(targetEmail).trim().toLowerCase() };
      const user = await User.findOne(query);
      if (!user) return res.status(404).json({ ok: false, error: 'Requested user not found' });
      console.log(`[n8n] /triage for targeted user: ${user.email}`);
      const result = await triageUser(user, maxEmails);
      return res.json({ ok: true, triggeredAt: new Date().toISOString(), ...result });
    } catch (err) {
      return res.status(500).json({ ok: false, error: err.message });
    }
  }

  // 2. If 'all=true' is explicitly requested
  if (req.query?.all === 'true' || req.body?.all === true) {
    console.log('[n8n] /triage triggered for ALL users');
    try {
      const result = await triageAllUsers(maxEmails);
      return res.json(result);
    } catch (err) {
      return res.status(500).json({ ok: false, error: err.message });
    }
  }

  // 3. DEFAULT: Triage ONLY the currently ACTIVE logged-in user!
  try {
    const activeUser = await User.findOne({
      isCurrentActive: true,
      'tokens.access_token': { $exists: true, $ne: null }
    });

    if (!activeUser) {
      return res.json({
        ok: true,
        message: 'No active logged-in user with Google connected. Waiting for login.',
        usersProcessed: 0,
        totalProcessed: 0,
        results: []
      });
    }

    console.log(`[n8n] /triage executing ONLY for active user: ${activeUser.email}`);
    const result = await triageUser(activeUser, maxEmails);
    res.json({
      ok: true,
      triggeredAt: new Date().toISOString(),
      userTargeted: activeUser.email,
      ...result
    });
  } catch (err) {
    console.error('[n8n] /triage error:', err.message);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ──────────────────────────────────────────────
// POST /n8n/triage/:userId — Triage ONE specific user
// Useful for targeted n8n flows
// ──────────────────────────────────────────────
router.post('/triage/:userId', verifyWebhookSecret, async (req, res) => {
  const { userId } = req.params;
  console.log(`[n8n] Single-user triage for userId=${userId}`);

  try {
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ ok: false, error: 'User not found' });

    const maxEmails = parseInt(req.body?.maxEmails) || parseInt(process.env.EMAILS_PER_CYCLE) || 5;
    const result = await triageUser(user, maxEmails);
    const hasAuthError = result.errors.some(e => e.step === 'auth' || e.step === 'gmail_list');

    res.json({ ok: !hasAuthError, triggeredAt: new Date().toISOString(), ...result });
  } catch (err) {
    console.error('[n8n] Single-user triage error:', err.message);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ──────────────────────────────────────────────
// GET /n8n/users — List all Google-connected users
// n8n Orchestrator calls this first, then fans out
// one per-user triage sub-workflow per returned user
// ──────────────────────────────────────────────
router.get('/users', verifyWebhookSecret, async (req, res) => {
  try {
    const users = await User.find(
      { 'tokens.access_token': { $exists: true, $ne: null } },
      { _id: 1, email: 1, name: 1, createdAt: 1 }   // only expose safe fields
    ).lean();

    const payload = users.map(u => ({
      userId: u._id.toString(),
      email: u.email,
      name: u.name || u.email.split('@')[0],
      createdAt: u.createdAt,
      // Pre-built URL for n8n HTTP Request node
      triageUrl: `http://localhost:5000/n8n/triage/${u._id.toString()}`
    }));

    console.log(`[n8n] /users → returning ${payload.length} connected user(s)`);
    res.json({ ok: true, count: payload.length, users: payload });
  } catch (err) {
    console.error('[n8n] /users error:', err.message);
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.triageAllUsers = triageAllUsers;
router.triageUser = triageUser;

module.exports = router;

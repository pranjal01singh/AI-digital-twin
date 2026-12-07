const express = require('express');
const { google } = require('googleapis');
const User = require('../models/User');
const ActionHistory = require('../models/ActionHistory');
const { createMeetingEvent } = require('../services/calendarService');
const {
  triageUserEmails,
  subscribeUserProgress,
  getUserTriageState,
  createAuthedClientForUser,
  isGoogleGrantError,
  readPositiveInt
} = require('../services/triageService');
const authMiddleware = require('../middleware/authMiddleware');
const router = express.Router();

async function getAuthedClient(userId) {
  const user = await User.findById(userId);
  if (!user) throw new Error('User not found');
  return createAuthedClientForUser(user);
}

router.get('/run-cycle', async (req, res) => {
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET || !process.env.GOOGLE_REDIRECT_URI) {
    return res.status(500).json({ error: 'Google OAuth env variables are missing' });
  }

  if (!process.env.GEMINI_API_KEY) {
    return res.status(500).json({ error: 'GEMINI_API_KEY is missing in .env' });
  }

  try {
    const users = await User.find({});
    const results = [];
    const skippedResults = [];
    const errors = [];
    let skipped = 0;
    const emailsPerUser = readPositiveInt(process.env.EMAILS_PER_CYCLE, 3);

    for (const user of users) {
      try {
        const outcome = await triageUserEmails(user, { maxEmails: emailsPerUser });
        if (outcome.authError) {
          errors.push({ userId: user._id, email: user.email, error: outcome.authError.message });
          continue;
        }

        for (const r of outcome.results) {
          results.push({ userId: user._id, email: user.email, subject: r.subject, analysis: r.analysis });
        }
        skippedResults.push(...outcome.skippedResults);
        skipped += outcome.skipped;
        errors.push(...outcome.errors);
      } catch (innerErr) {
        console.error(`Failed for user ${user.email}:`, innerErr.message);
        errors.push({ userId: user._id, email: user.email, error: innerErr.message });
      }
    }

    res.json({
      processed: results.length,
      skipped,
      failed: errors.length,
      results,
      skippedResults,
      errors
    });
  } catch (err) {
    console.error('Run-cycle error:', err);
    res.status(500).json({ error: 'Cycle failed' });
  }
});

async function runCycleForUser(req, res) {
  const userId = req.params.userId;
  try {
    const outcome = await triageUserEmails(userId, {
      maxEmails: readPositiveInt(process.env.EMAILS_PER_CYCLE, 5)
    });

    if (outcome.notFound) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (outcome.authError) {
      if (outcome.authError.status === 401) {
        return res.status(401).json({
          error: outcome.authError.error,
          message: outcome.authError.message
        });
      }
      return res.status(outcome.authError.status || 400).json({ error: outcome.authError.error });
    }

    res.json({
      processed: outcome.results.length,
      skipped: outcome.skipped,
      failed: outcome.errors.length,
      results: outcome.results.map((r) => ({
        email: outcome.email,
        subject: r.subject,
        analysis: r.analysis,
        meetLink: r.meetLink
      })),
      errors: outcome.errors,
      ...(outcome.emptyInbox ? { message: 'No new unread emails in inbox' } : {})
    });
  } catch (err) {
    console.error('Run-cycle error:', err);
    if (isGoogleGrantError(err)) {
      await User.findByIdAndUpdate(userId, { $unset: { tokens: '' } });
      return res.status(401).json({
        error: 'invalid_grant',
        message: 'Google authorization expired or revoked. Please click "Connect Google" to re-authorize.'
      });
    }
    res.status(500).json({ error: err.message || 'Cycle failed' });
  }
}

// Authenticated endpoint for the current user to trigger their run-cycle
router.get('/my/run-cycle', authMiddleware, async (req, res) => {
  req.params.userId = req.userId;
  return runCycleForUser(req, res);
});

// Authenticated endpoint returning live background triage progress snapshot
router.get('/my/triage-status', authMiddleware, (req, res) => {
  res.json(getUserTriageState(req.userId));
});

// Authenticated SSE stream for live background triage progress
router.get('/my/run-cycle/stream', authMiddleware, async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  let closed = false;
  const writeEvent = (eventName, payload) => {
    if (closed) return;
    res.write(`event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`);
  };

  const unsubscribe = subscribeUserProgress(req.userId, (snapshot) => {
    writeEvent('progress', snapshot);
  });

  req.on('close', () => {
    closed = true;
    unsubscribe();
  });

  try {
    const outcome = await triageUserEmails(req.userId, {
      maxEmails: readPositiveInt(process.env.EMAILS_PER_CYCLE, 5)
    });

    if (outcome.notFound) {
      writeEvent('error_result', { status: 404, error: 'User not found' });
    } else if (outcome.authError) {
      writeEvent('error_result', {
        status: outcome.authError.status || 400,
        error: outcome.authError.error,
        message: outcome.authError.message
      });
    } else {
      writeEvent('complete', {
        processed: outcome.results.length,
        skipped: outcome.skipped,
        failed: outcome.errors.length,
        results: outcome.results.map((r) => ({
          email: outcome.email,
          subject: r.subject,
          analysis: r.analysis,
          meetLink: r.meetLink
        })),
        errors: outcome.errors,
        ...(outcome.emptyInbox ? { message: 'No new unread emails in inbox' } : {})
      });
    }
  } catch (err) {
    console.error('Run-cycle stream error:', err);
    if (isGoogleGrantError(err)) {
      await User.findByIdAndUpdate(req.userId, { $unset: { tokens: '' } }).catch(() => {});
      writeEvent('error_result', {
        status: 401,
        error: 'invalid_grant',
        message: 'Google authorization expired or revoked. Please click "Connect Google" to re-authorize.'
      });
    } else {
      writeEvent('error_result', {
        status: 500,
        error: err.message || 'Cycle failed'
      });
    }
  } finally {
    unsubscribe();
    if (!closed) res.end();
  }
});

// Route that reuses the single-user handler (keeps existing behavior)
router.get('/run-cycle/:userId', async (req, res) => runCycleForUser(req, res));

// Authenticated endpoint to fetch current user's history
router.get('/my/history', authMiddleware, async (req, res) => {
  try {
    const history = await ActionHistory.find({ userId: req.userId }).sort({ createdAt: -1 });
    res.json({ history });
  } catch (err) {
    console.error('Fetch my history error:', err);
    res.status(500).json({ error: 'Failed to fetch history' });
  }
});

// Authenticated endpoint to clear all history for the user
router.delete('/my/history', authMiddleware, async (req, res) => {
  try {
    await ActionHistory.deleteMany({ userId: req.userId });
    res.json({ success: true, message: 'Triage history cleared successfully' });
  } catch (err) {
    console.error('Clear history error:', err);
    res.status(500).json({ error: 'Failed to clear history' });
  }
});

// Authenticated endpoint to delete a specific action record
router.delete('/actions/:id', authMiddleware, async (req, res) => {
  try {
    const deleted = await ActionHistory.findOneAndDelete({ _id: req.params.id, userId: req.userId });
    if (!deleted) return res.status(404).json({ error: 'Item not found' });
    res.json({ success: true, message: 'Item deleted successfully' });
  } catch (err) {
    console.error('Delete action error:', err);
    res.status(500).json({ error: 'Failed to delete item' });
  }
});

// Authenticated endpoint to sync and clean up deleted/trashed emails from ActionHistory
router.post('/my/sync-clean', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    let auth;
    try {
      auth = await getAuthedClient(user._id);
    } catch (authErr) {
      return res.status(400).json({ error: authErr.message });
    }

    const gmail = google.gmail({ version: 'v1', auth });
    const records = await ActionHistory.find({ userId: user._id });
    let removedCount = 0;

    for (const record of records) {
      if (!record.gmailMessageId) continue;
      try {
        const msg = await gmail.users.messages.get({
          userId: 'me',
          id: record.gmailMessageId,
          format: 'minimal'
        });
        if (msg.data.labelIds && msg.data.labelIds.includes('TRASH')) {
          await ActionHistory.findByIdAndDelete(record._id);
          removedCount += 1;
        }
      } catch (msgErr) {
        if (msgErr.code === 404 || msgErr.status === 404) {
          await ActionHistory.findByIdAndDelete(record._id);
          removedCount += 1;
        }
      }
    }

    res.json({ success: true, message: `Cleaned up ${removedCount} deleted/trashed items`, removedCount });
  } catch (err) {
    console.error('Sync clean error:', err);
    res.status(500).json({ error: err.message || 'Failed to sync & clean' });
  }
});

// Authenticated endpoint to approve an action item
router.post('/actions/:id/approve', authMiddleware, async (req, res) => {
  try {
    const record = await ActionHistory.findOne({
      _id: req.params.id,
      userId: req.userId
    });

    if (!record) {
      return res.status(404).json({ error: 'Action record not found' });
    }

    record.status = 'approved';

    let meetLink = record.meetLink || '';
    if (record.suggestedAction === 'schedule_meeting') {
      try {
        const event = await createMeetingEvent(record.userId, record);
        meetLink = event.hangoutLink || '';
        record.meetLink = meetLink;
      } catch (calErr) {
        console.error('Calendar event creation error on approval:', calErr.message);
      }
    }

    await record.save();
    res.json({ success: true, record, meetLink });
  } catch (err) {
    console.error('Approve action error:', err);
    res.status(500).json({ error: err.message || 'Failed to approve action' });
  }
});

// Authenticated endpoint to reject an action item
router.post('/actions/:id/reject', authMiddleware, async (req, res) => {
  try {
    const record = await ActionHistory.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      { status: 'rejected' },
      { returnDocument: 'after' }
    );

    if (!record) {
      return res.status(404).json({ error: 'Action record not found' });
    }

    res.json({ success: true, record });
  } catch (err) {
    console.error('Reject action error:', err);
    res.status(500).json({ error: err.message || 'Failed to reject action' });
  }
});

module.exports = router;

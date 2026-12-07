const { google } = require('googleapis');
const User = require('../models/User');
const ActionHistory = require('../models/ActionHistory');
const { classifyEmail, isQuotaError } = require('./geminiService');
const { sendApprovalMessage } = require('./slackService');
const { createMeetingEvent } = require('./calendarService');

const STALE_PROCESSING_MS = 5 * 60 * 1000;
const inFlightUserTriage = new Map();
const userTriageState = new Map();
const userProgressListeners = new Map();
const cancelledRunIds = new Set();
const activeRunIdByUser = new Map();

function cancelUserTriage(userId) {
  const key = String(userId);
  const activeRunId = activeRunIdByUser.get(key);
  if (!activeRunId) return false;

  cancelledRunIds.add(activeRunId);
  emitProgress(
    key,
    null,
    { active: false, phase: 'cancelled', message: 'Stopped: user logged out' },
    'Stopped email fetching because user logged out',
    'warning'
  );
  return true;
}

function readPositiveInt(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function isGoogleGrantError(err) {
  return (
    err?.message?.includes('invalid_grant') ||
    err?.message?.includes('invalid_token') ||
    err?.status === 401 ||
    err?.code === 401
  );
}

function getUserTriageState(userId) {
  return (
    userTriageState.get(String(userId)) || {
      active: false,
      phase: 'idle',
      message: '',
      total: 0,
      current: 0,
      processed: 0,
      skipped: 0,
      failed: 0,
      logs: [],
      updatedAt: null
    }
  );
}

function subscribeUserProgress(userId, listener) {
  const key = String(userId);
  if (!userProgressListeners.has(key)) {
    userProgressListeners.set(key, new Set());
  }
  const listeners = userProgressListeners.get(key);
  listeners.add(listener);

  // Immediately push current snapshot so late subscribers (e.g. clicking while auto-sync runs) catch up
  const current = userTriageState.get(key);
  if (current) {
    try {
      listener(current);
    } catch {
      // ignore listener errors
    }
  }

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      userProgressListeners.delete(key);
    }
  };
}

function emitProgress(userId, emailLabel, patch, logText, logType = 'info') {
  const key = String(userId);
  const prev = getUserTriageState(key);
  const logs = Array.isArray(prev.logs) ? [...prev.logs] : [];

  if (logText) {
    logs.push({
      time: new Date().toISOString(),
      text: logText,
      type: logType
    });
    if (logs.length > 25) {
      logs.splice(0, logs.length - 25);
    }
    console.log(`[Triage${emailLabel ? `:${emailLabel}` : ''}] ${logText}`);
  }

  const next = {
    ...prev,
    ...patch,
    logs,
    updatedAt: new Date().toISOString()
  };

  userTriageState.set(key, next);

  const listeners = userProgressListeners.get(key);
  if (listeners) {
    for (const listener of listeners) {
      try {
        listener(next);
      } catch {
        // ignore broken SSE listeners
      }
    }
  }

  return next;
}

function historyToResult(history, user) {
  return {
    userId: user._id,
    email: user.email,
    subject: history.subject,
    skipped: true,
    status: history.status,
    analysis: {
      category: history.category,
      summary: history.summary,
      suggested_action: history.suggestedAction,
      meeting_date: history.meetingDate || null,
      meeting_time: history.meetingTime || null,
      meeting_duration_minutes: history.meetingDurationMinutes || 30,
      confidence: history.confidence,
      requires_approval: history.requiresApproval
    }
  };
}

function createAuthedClientForUser(user) {
  if (!user.tokens || (!user.tokens.access_token && !user.tokens.refresh_token)) {
    throw new Error('Google account is not connected. Please click "Connect Gmail" to authorize access.');
  }

  const client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );
  client.setCredentials(user.tokens);

  client.on('tokens', async (newTokens) => {
    try {
      if (newTokens.refresh_token) user.tokens.refresh_token = newTokens.refresh_token;
      if (newTokens.access_token) user.tokens.access_token = newTokens.access_token;
      if (newTokens.expiry_date) user.tokens.expiry_date = newTokens.expiry_date;
      await user.save();
    } catch (saveErr) {
      console.error(`Failed to persist refreshed Google tokens for ${user.email}:`, saveErr.message);
    }
  });

  return client;
}

async function claimEmailRecord({ userId, gmailMessageId, subject, from, snippet, existing }) {
  if (existing) {
    if (existing.status !== 'processing' && existing.status !== 'processing_failed') {
      return { record: null, alreadyDone: existing };
    }

    if (existing.status === 'processing') {
      const ageMs = Date.now() - new Date(existing.createdAt).getTime();
      if (ageMs < STALE_PROCESSING_MS) {
        return { record: null, alreadyDone: existing };
      }
    }

    const reclaimed = await ActionHistory.findOneAndUpdate(
      { _id: existing._id, status: existing.status },
      {
        $set: { subject, from, snippet, status: 'processing', createdAt: new Date() },
        $unset: { error: '' }
      },
      { returnDocument: 'after' }
    );

    if (!reclaimed) {
      const current = await ActionHistory.findOne({ userId, gmailMessageId });
      return { record: null, alreadyDone: current };
    }

    return { record: reclaimed, alreadyDone: null };
  }

  try {
    const created = await ActionHistory.create({
      userId,
      gmailMessageId,
      subject,
      from,
      snippet,
      status: 'processing'
    });
    return { record: created, alreadyDone: null };
  } catch (createErr) {
    if (createErr.code !== 11000) throw createErr;

    const current = await ActionHistory.findOne({ userId, gmailMessageId });
    return { record: null, alreadyDone: current };
  }
}

async function executeUserTriage(userOrId, options = {}) {
  const user = typeof userOrId === 'object' && userOrId !== null && userOrId._id
    ? userOrId
    : await User.findById(userOrId);

  if (!user) {
    return {
      notFound: true,
      userId: userOrId,
      email: null,
      processed: 0,
      skipped: 0,
      results: [],
      skippedResults: [],
      errors: [{ step: 'user', message: 'User not found' }],
      emptyInbox: false
    };
  }

  const userIdStr = String(user._id);
  const runId = options.runId || `${userIdStr}:${Date.now()}:${Math.random()}`;
  const isCancelled = () => cancelledRunIds.has(runId);
  const cancelledResponse = () => ({
    userId: user._id,
    email: user.email,
    processed: results.length,
    skipped,
    results,
    skippedResults,
    errors,
    cancelled: true,
    emptyInbox: false
  });
  const maxEmails = readPositiveInt(options.maxEmails ?? process.env.EMAILS_PER_CYCLE, 5);
  const results = [];
  const skippedResults = [];
  const errors = [];
  let skipped = 0;

  // Reset progress logs for this new cycle
  userTriageState.set(userIdStr, {
    active: true,
    phase: 'connecting',
    message: 'Connecting to Gmail...',
    total: 0,
    current: 0,
    processed: 0,
    skipped: 0,
    failed: 0,
    logs: [],
    updatedAt: new Date().toISOString()
  });
  emitProgress(userIdStr, user.email, { active: true, phase: 'connecting', message: 'Connecting to Gmail...' }, 'Connecting to Gmail...');

  let auth;
  try {
    auth = createAuthedClientForUser(user);
  } catch (authErr) {
    if (isGoogleGrantError(authErr)) {
      await User.findByIdAndUpdate(user._id, { $unset: { tokens: '' } });
      const msg = 'Google authorization expired or revoked. Please click "Connect Google" to re-authorize.';
      emitProgress(userIdStr, user.email, { active: false, phase: 'error', message: msg }, msg, 'error');
      return {
        userId: user._id,
        email: user.email,
        processed: 0,
        skipped: 0,
        results,
        skippedResults,
        errors: [{ step: 'auth', message: 'invalid_grant — tokens cleared. User must reconnect Google.' }],
        authError: { status: 401, error: 'invalid_grant', message: msg },
        emptyInbox: false
      };
    }
    emitProgress(userIdStr, user.email, { active: false, phase: 'error', message: authErr.message }, authErr.message, 'error');
    return {
      userId: user._id,
      email: user.email,
      processed: 0,
      skipped: 0,
      results,
      skippedResults,
      errors: [{ step: 'auth', message: authErr.message }],
      authError: { status: 400, error: authErr.message, message: authErr.message },
      emptyInbox: false
    };
  }

  const gmail = google.gmail({ version: 'v1', auth });

  emitProgress(
    userIdStr,
    user.email,
    { phase: 'fetching_list', message: `Fetching up to ${maxEmails} unread inbox emails...` },
    `Fetching up to ${maxEmails} unread inbox emails...`
  );

  let list;
  try {
    list = await gmail.users.messages.list({
      userId: 'me',
      maxResults: maxEmails,
      q: 'is:unread in:inbox -in:trash -in:spam'
    });
  } catch (listErr) {
    if (isGoogleGrantError(listErr)) {
      await User.findByIdAndUpdate(user._id, { $unset: { tokens: '' } });
      const msg = 'Google authorization expired or revoked (invalid_grant). Please click "Connect Google" to re-authorize.';
      emitProgress(userIdStr, user.email, { active: false, phase: 'error', message: msg }, msg, 'error');
      return {
        userId: user._id,
        email: user.email,
        processed: 0,
        skipped: 0,
        results,
        skippedResults,
        errors: [{ step: 'gmail_list', message: 'invalid_grant — tokens cleared. User must reconnect Google.' }],
        authError: { status: 401, error: 'invalid_grant', message: msg },
        emptyInbox: false
      };
    }
    emitProgress(userIdStr, user.email, { active: false, phase: 'error', message: listErr.message }, `Gmail error: ${listErr.message}`, 'error');
    throw listErr;
  }

  if (isCancelled()) return cancelledResponse();

  const messages = list.data.messages || [];
  if (messages.length === 0) {
    emitProgress(
      userIdStr,
      user.email,
      { active: false, phase: 'done', message: 'No new unread emails in inbox', total: 0, current: 0 },
      'No new unread emails in inbox',
      'success'
    );
    return {
      userId: user._id,
      email: user.email,
      processed: 0,
      skipped: 0,
      results,
      skippedResults,
      errors,
      emptyInbox: true
    };
  }

  emitProgress(
    userIdStr,
    user.email,
    { phase: 'checking_history', message: `Found ${messages.length} unread email(s). Checking already triaged...`, total: messages.length, current: 0 },
    `Found ${messages.length} unread email(s). Checking existing triage history...`
  );

  // Batch-load existing ActionHistory records in one DB round-trip
  const messageIds = messages.map((m) => m.id);
  const existingDocs = await ActionHistory.find({
    userId: user._id,
    gmailMessageId: { $in: messageIds }
  });
  const existingById = new Map(existingDocs.map((doc) => [doc.gmailMessageId, doc]));

  const pendingMessages = [];
  for (const msg of messages) {
    const existing = existingById.get(msg.id);
    if (existing) {
      const isRetryableFailed = existing.status === 'processing_failed';
      const isStaleProcessing =
        existing.status === 'processing' &&
        Date.now() - new Date(existing.createdAt).getTime() >= STALE_PROCESSING_MS;

      if (!isRetryableFailed && !isStaleProcessing) {
        skippedResults.push(historyToResult(existing, user));
        skipped += 1;
        continue;
      }
    }
    pendingMessages.push({ msg, existing });
  }

  if (pendingMessages.length === 0) {
    const doneMsg = `All ${skipped} unread email(s) already triaged!`;
    emitProgress(
      userIdStr,
      user.email,
      {
        active: false,
        phase: 'done',
        message: doneMsg,
        total: messages.length,
        current: messages.length,
        processed: 0,
        skipped,
        failed: 0
      },
      doneMsg,
      'success'
    );
    return {
      userId: user._id,
      email: user.email,
      processed: 0,
      skipped,
      results,
      skippedResults,
      errors,
      emptyInbox: false
    };
  }

  emitProgress(
    userIdStr,
    user.email,
    {
      phase: 'loading_emails',
      message: `Loading ${pendingMessages.length} new email(s) from Gmail (${skipped} skipped)...`,
      skipped
    },
    `Loading ${pendingMessages.length} new email(s) from Gmail (${skipped} already triaged skipped)`
  );

  // Fetch all pending Gmail message bodies in parallel
  const fetchedDetails = await Promise.all(
    pendingMessages.map(async ({ msg, existing }) => {
      try {
        const detail = await gmail.users.messages.get({
          userId: 'me',
          id: msg.id,
          format: 'full'
        });
        return { msg, existing, detail };
      } catch (getErr) {
        if (getErr.code === 404 || getErr.status === 404) {
          return { msg, existing, missing: true };
        }
        return { msg, existing, fetchError: getErr };
      }
    })
  );

  let processedIndex = skipped;
  for (const item of fetchedDetails) {
    if (isCancelled()) return cancelledResponse();
    const { msg, existing, detail, missing, fetchError } = item;
    processedIndex += 1;

    if (missing) {
      skipped += 1;
      emitProgress(userIdStr, user.email, { current: processedIndex, skipped }, `Skipped deleted message ${msg.id}`);
      continue;
    }

    if (fetchError) {
      errors.push({
        userId: user._id,
        email: user.email,
        messageId: msg.id,
        subject: '(Fetch failed)',
        step: 'gmail_get',
        message: fetchError.message,
        error: fetchError.message
      });
      emitProgress(
        userIdStr,
        user.email,
        { current: processedIndex, failed: errors.length },
        `Failed loading email ${msg.id}: ${fetchError.message}`,
        'error'
      );
      continue;
    }

    let subject = '(No Subject)';
    let claimedRecord = null;

    try {
      const headers = detail.data.payload?.headers || [];
      subject = headers.find((h) => h.name === 'Subject')?.value || '(No Subject)';
      const from = headers.find((h) => h.name === 'From')?.value || '';
      const snippet = detail.data.snippet || '';

      const claim = await claimEmailRecord({
        userId: user._id,
        gmailMessageId: msg.id,
        subject,
        from,
        snippet,
        existing
      });

      if (!claim.record) {
        if (claim.alreadyDone) {
          skippedResults.push(historyToResult(claim.alreadyDone, user));
        }
        skipped += 1;
        emitProgress(userIdStr, user.email, { current: processedIndex, skipped }, `Skipped "${subject}" (already handled)`);
        continue;
      }

      claimedRecord = claim.record;

      emitProgress(
        userIdStr,
        user.email,
        {
          phase: 'classifying',
          current: processedIndex,
          message: `Analyzing email ${processedIndex}/${messages.length} with Gemini AI: ${subject}`
        },
        `Analyzing (${processedIndex}/${messages.length}): "${subject}"`
      );

      const analysis = await classifyEmail(
        { subject, from, snippet },
        {
          onRetry: (delayMs, attempt, maxRetries, info = {}) => {
            const secs = Math.max(1, Math.ceil(delayMs / 1000));
            let retryMsg;
            if (info.reason === 'fallback' && info.nextModel) {
              retryMsg = `${info.model} busy/unavailable — switching to ${info.nextModel} for "${subject}"...`;
            } else if (info.reason === 'unavailable') {
              retryMsg = `${info.model || 'Gemini'} busy (503) — retrying "${subject}" in ${secs}s...`;
            } else {
              retryMsg = `Gemini quota wait (${attempt}/${maxRetries}): retrying "${subject}" in ${secs}s...`;
            }
            emitProgress(
              userIdStr,
              user.email,
              {
                phase: 'rate_limit_wait',
                message: retryMsg
              },
              retryMsg,
              'warning'
            );
          }
        }
      );

      if (isCancelled()) {
        await ActionHistory.findByIdAndDelete(claimedRecord._id).catch(() => {});
        return cancelledResponse();
      }

      const targetStatus = analysis.requires_approval ? 'pending_approval' : 'auto_completed';

      let updatedRecord = await ActionHistory.findByIdAndUpdate(
        claimedRecord._id,
        {
          $set: {
            subject,
            from,
            snippet,
            category: analysis.category,
            summary: analysis.summary,
            suggestedAction: analysis.suggested_action,
            meetingDate: analysis.meeting_date,
            meetingTime: analysis.meeting_time,
            meetingDurationMinutes: analysis.meeting_duration_minutes || 30,
            confidence: analysis.confidence,
            requiresApproval: analysis.requires_approval,
            status: targetStatus
          },
          $unset: { error: '' }
        },
        { returnDocument: 'after' }
      );

      let meetLink = '';
      if (!analysis.requires_approval && analysis.suggested_action === 'schedule_meeting') {
        emitProgress(
          userIdStr,
          user.email,
          { phase: 'scheduling', message: `Creating Google Calendar meeting for "${subject}"...` },
          `Creating Google Calendar event for "${subject}"`
        );
        try {
          const event = await createMeetingEvent(user._id, updatedRecord);
          meetLink = event.hangoutLink || '';
          if (meetLink) {
            updatedRecord.meetLink = meetLink;
            await updatedRecord.save();
          }
        } catch (calErr) {
          console.error(`Auto calendar event creation error for ${user.email}:`, calErr.message);
        }
      }

      if (analysis.requires_approval) {
        emitProgress(
          userIdStr,
          user.email,
          { phase: 'notifying_slack', message: `Sending Slack approval for "${subject}"...` },
          `Sending Slack approval request for "${subject}"`
        );
        try {
          await sendApprovalMessage(updatedRecord);
        } catch (slackErr) {
          console.error(`Slack approval message failed for ${user.email}:`, slackErr.message);
          errors.push({
            userId: user._id,
            email: user.email,
            messageId: msg.id,
            subject,
            step: 'slack',
            message: `Slack approval message failed: ${slackErr.message}`,
            error: `Slack approval message failed: ${slackErr.message}`
          });
        }
      }

      results.push({
        messageId: msg.id,
        subject,
        analysis,
        status: updatedRecord.status,
        meetLink
      });

      emitProgress(
        userIdStr,
        user.email,
        {
          current: processedIndex,
          processed: results.length,
          message: `Classified "${subject}" as ${analysis.category}`
        },
        `Done (${processedIndex}/${messages.length}): "${subject}" → ${analysis.category} (${targetStatus})`,
        'success'
      );
    } catch (emailErr) {
      if (emailErr.code === 11000) {
        const current = await ActionHistory.findOne({ userId: user._id, gmailMessageId: msg.id });
        if (current) skippedResults.push(historyToResult(current, user));
        skipped += 1;
        continue;
      }

      const errorMessage = isQuotaError(emailErr)
        ? 'Gemini quota exceeded. Try again after a minute, reduce EMAILS_PER_CYCLE, or enable billing for a higher quota.'
        : emailErr.message;

      if (claimedRecord?._id) {
        await ActionHistory.findByIdAndUpdate(claimedRecord._id, {
          $set: { status: 'processing_failed', error: errorMessage }
        }).catch(() => {});
      }

      errors.push({
        userId: user._id,
        email: user.email,
        messageId: msg.id,
        subject,
        step: 'message',
        message: errorMessage,
        error: errorMessage
      });

      emitProgress(
        userIdStr,
        user.email,
        { current: processedIndex, failed: errors.length },
        `Failed "${subject}": ${errorMessage}`,
        'error'
      );
    }
  }

  const summaryMsg = `Triage complete! Processed: ${results.length}, Skipped: ${skipped}${errors.length ? `, Failed: ${errors.length}` : ''}`;
  emitProgress(
    userIdStr,
    user.email,
    {
      active: false,
      phase: 'done',
      current: messages.length,
      total: messages.length,
      processed: results.length,
      skipped,
      failed: errors.length,
      message: summaryMsg
    },
    summaryMsg,
    errors.length > 0 && results.length === 0 ? 'warning' : 'success'
  );

  return {
    userId: user._id,
    email: user.email,
    processed: results.length,
    skipped,
    results,
    skippedResults,
    errors,
    emptyInbox: false
  };
}

/**
 * Coalesces concurrent triage runs for the same user so parallel requests
 * (e.g. React StrictMode, startup auto-triage, manual clicks) share one flight
 * and never race on Gmail/Gemini/ActionHistory.
 */
function triageUserEmails(userOrId, options = {}) {
  const userId = typeof userOrId === 'object' && userOrId !== null && userOrId._id
    ? String(userOrId._id)
    : String(userOrId);

  if (inFlightUserTriage.has(userId)) {
    return inFlightUserTriage.get(userId);
  }

  const runId = `${userId}:${Date.now()}:${Math.random()}`;
  activeRunIdByUser.set(userId, runId);

  const runPromise = executeUserTriage(userOrId, { ...options, runId }).finally(() => {
    inFlightUserTriage.delete(userId);
    if (activeRunIdByUser.get(userId) === runId) {
      activeRunIdByUser.delete(userId);
    }
    cancelledRunIds.delete(runId);
  });

  inFlightUserTriage.set(userId, runPromise);
  return runPromise;
}

module.exports = {
  triageUserEmails,
  cancelUserTriage,
  subscribeUserProgress,
  getUserTriageState,
  createAuthedClientForUser,
  isGoogleGrantError,
  readPositiveInt
};

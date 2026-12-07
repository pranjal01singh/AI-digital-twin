const assert = require('node:assert/strict');
const test = require('node:test');
const { google } = require('googleapis');
const User = require('../models/User');
const ActionHistory = require('../models/ActionHistory');
const geminiService = require('../services/geminiService');
const slackService = require('../services/slackService');

test('triageUserEmails coalesces concurrent runs, streams progress, and handles E11000 gracefully', async (t) => {
  const userId = '6a7b074fd04e6c6c1a1d76bd';
  const fakeUser = {
    _id: userId,
    email: 'test-user@example.com',
    tokens: { access_token: 'fake-access', refresh_token: 'fake-refresh' },
    save: async () => {}
  };

  let gmailListCalls = 0;
  let geminiCalls = 0;
  let slackCalledWith = null;

  const origUserFindById = User.findById;
  const origGmail = google.gmail;
  const origFind = ActionHistory.find;
  const origFindOne = ActionHistory.findOne;
  const origCreate = ActionHistory.create;
  const origFindByIdAndUpdate = ActionHistory.findByIdAndUpdate;
  const origFindOneAndUpdate = ActionHistory.findOneAndUpdate;
  const origClassify = geminiService.classifyEmail;
  const origSendApproval = slackService.sendApprovalMessage;

  t.after(() => {
    User.findById = origUserFindById;
    google.gmail = origGmail;
    ActionHistory.find = origFind;
    ActionHistory.findOne = origFindOne;
    ActionHistory.create = origCreate;
    ActionHistory.findByIdAndUpdate = origFindByIdAndUpdate;
    ActionHistory.findOneAndUpdate = origFindOneAndUpdate;
    geminiService.classifyEmail = origClassify;
    slackService.sendApprovalMessage = origSendApproval;
  });

  User.findById = async () => fakeUser;

  google.gmail = () => ({
    users: {
      messages: {
        list: async () => {
          gmailListCalls += 1;
          await new Promise((r) => setTimeout(r, 25));
          return {
            data: {
              messages: [{ id: 'msg-already-1' }, { id: 'msg-dup-race' }, { id: 'msg-new-approval' }]
            }
          };
        },
        get: async ({ id }) => ({
          data: {
            snippet: `Snippet for ${id}`,
            payload: {
              headers: [
                { name: 'Subject', value: `Subject ${id}` },
                { name: 'From', value: 'sender@example.com' }
              ]
            }
          }
        })
      }
    }
  });

  ActionHistory.find = async () => [
    {
      _id: 'hist-1',
      userId,
      gmailMessageId: 'msg-already-1',
      subject: 'Already processing',
      status: 'processing',
      createdAt: new Date()
    }
  ];

  // Simulate msg-already-1 existing as 'processing' (fresh lock),
  // msg-dup-race hitting E11000 on create,
  // and msg-new-approval succeeding.
  ActionHistory.findOne = async ({ gmailMessageId }) => {
    if (gmailMessageId === 'msg-already-1') {
      return {
        _id: 'hist-1',
        userId,
        gmailMessageId,
        subject: 'Already processing',
        status: 'processing',
        createdAt: new Date()
      };
    }
    if (gmailMessageId === 'msg-dup-race' && createAttemptedForDup) {
      return {
        _id: 'hist-dup',
        userId,
        gmailMessageId,
        subject: 'Dup race',
        status: 'auto_completed',
        createdAt: new Date()
      };
    }
    return null;
  };

  let createAttemptedForDup = false;
  ActionHistory.create = async (doc) => {
    if (doc.gmailMessageId === 'msg-dup-race') {
      createAttemptedForDup = true;
      const dupErr = new Error('E11000 duplicate key error');
      dupErr.code = 11000;
      throw dupErr;
    }
    return { ...doc, _id: 'hist-new-1' };
  };

  ActionHistory.findByIdAndUpdate = async (id, update) => ({
    _id: id,
    userId,
    gmailMessageId: 'msg-new-approval',
    ...update.$set
  });

  ActionHistory.findOneAndUpdate = async () => null;

  geminiService.classifyEmail = async () => {
    geminiCalls += 1;
    return {
      category: 'important',
      summary: 'Important summary',
      suggested_action: 'reply',
      confidence: 0.9,
      requires_approval: true,
      meeting_date: null,
      meeting_time: null,
      meeting_duration_minutes: 30
    };
  };

  slackService.sendApprovalMessage = async (record) => {
    slackCalledWith = record;
  };

  // Re-require triageService & n8n after patching geminiService/slackService exports
  delete require.cache[require.resolve('../services/triageService')];
  delete require.cache[require.resolve('../routes/n8n')];
  const freshTriage = require('../services/triageService');
  const freshN8n = require('../routes/n8n');

  const progressEvents = [];
  const unsubscribe = freshTriage.subscribeUserProgress(userId, (snapshot) => {
    progressEvents.push(snapshot);
  });

  // Fire 3 concurrent runs for the same user (like StrictMode + startup + manual click)
  const [res1, res2, res3] = await Promise.all([
    freshTriage.triageUserEmails(userId, { maxEmails: 5 }),
    freshTriage.triageUserEmails(fakeUser, { maxEmails: 5 }),
    freshN8n.triageUser(fakeUser, 5)
  ]);

  unsubscribe();

  assert.equal(gmailListCalls, 1, 'Concurrent runs should coalesce into 1 Gmail list call');
  assert.equal(geminiCalls, 1, 'Only the newly claimed email should call Gemini once');
  assert.equal(res1.processed, 1);
  assert.equal(res2.processed, 1);
  assert.equal(res3.processed, 1);
  assert.equal(res1.skipped, 2, 'Fresh processing lock + E11000 race should both be skipped cleanly');
  assert.equal(res3.errors.length, 0);
  assert.ok(progressEvents.length >= 3, 'Should emit multiple live progress events');
  assert.equal(progressEvents[progressEvents.length - 1].phase, 'done');
  assert.equal(progressEvents[progressEvents.length - 1].active, false);
  assert.ok(slackCalledWith, 'Slack approval should receive full ActionHistory record');
  assert.equal(slackCalledWith.category, 'important');
  assert.equal(slackCalledWith.suggestedAction, 'reply');
  assert.equal(slackCalledWith._id, 'hist-new-1');

  // Cleanup cached re-requires so subsequent tests remain clean
  delete require.cache[require.resolve('../services/triageService')];
  delete require.cache[require.resolve('../routes/n8n')];
});

test('classifyEmail retries on 503 and falls back to secondary Gemini model', async (t) => {
  const { GoogleGenerativeAI } = require('@google/generative-ai');
  const origGetGenerativeModel = GoogleGenerativeAI.prototype.getGenerativeModel;
  const origDelay = process.env.GEMINI_MIN_DELAY_MS;
  const origTransient = process.env.GEMINI_TRANSIENT_RETRY_MS;
  process.env.GEMINI_MIN_DELAY_MS = '1';
  process.env.GEMINI_TRANSIENT_RETRY_MS = '1';

  const triedModels = [];
  const retryEvents = [];

  GoogleGenerativeAI.prototype.getGenerativeModel = function ({ model }) {
    return {
      generateContent: async () => {
        triedModels.push(model);
        if (model === 'gemini-3.5-flash') {
          const err = new Error('[503 Service Unavailable] This model is currently experiencing high demand.');
          err.status = 503;
          throw err;
        }
        return {
          response: {
            text: () =>
              JSON.stringify({
                category: 'important',
                summary: 'Final Round Interview scheduled',
                suggested_action: 'notify_user',
                confidence: 0.95,
                requires_approval: false,
                meeting_date: null,
                meeting_time: null,
                meeting_duration_minutes: 30
              })
          }
        };
      }
    };
  };

  t.after(() => {
    GoogleGenerativeAI.prototype.getGenerativeModel = origGetGenerativeModel;
    if (origDelay === undefined) delete process.env.GEMINI_MIN_DELAY_MS;
    else process.env.GEMINI_MIN_DELAY_MS = origDelay;
    if (origTransient === undefined) delete process.env.GEMINI_TRANSIENT_RETRY_MS;
    else process.env.GEMINI_TRANSIENT_RETRY_MS = origTransient;
    delete require.cache[require.resolve('../services/geminiService')];
  });

  delete require.cache[require.resolve('../services/geminiService')];
  const freshGemini = require('../services/geminiService');

  const analysis = await freshGemini.classifyEmail(
    { from: 'hr@company.com', subject: 'Final Round Interview', snippet: 'Your final round is tomorrow.' },
    { onRetry: (_ms, _a, _m, info) => retryEvents.push(info) }
  );

  assert.equal(analysis.category, 'important');
  assert.deepEqual(triedModels, ['gemini-3.5-flash', 'gemini-3.5-flash', 'gemini-3.5-flash-lite']);
  assert.ok(retryEvents.some((e) => e.reason === 'unavailable'));
  assert.ok(retryEvents.some((e) => e.reason === 'fallback' && e.nextModel === 'gemini-3.5-flash-lite'));
});

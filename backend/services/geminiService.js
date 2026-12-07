const { GoogleGenerativeAI } = require('@google/generative-ai');

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
let lastGeminiRequestAt = 0;
let geminiQueue = Promise.resolve();

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function readPositiveInt(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function isQuotaError(err) {
  return err?.status === 429 || /\b429\b|quota|too many requests/i.test(err?.message || '');
}

function isTransientError(err) {
  const status = err?.status || err?.code;
  if ([500, 502, 503, 504, 404].includes(Number(status))) return true;
  return /\b(500|502|503|504)\b|service unavailable|high demand|overloaded|temporarily unavailable|ECONNRESET|ETIMEDOUT|fetch failed/i.test(
    err?.message || ''
  );
}

function getModelCandidates() {
  const primary = (process.env.GEMINI_MODEL || 'gemini-3.5-flash').trim();
  const fallbackEnv = process.env.GEMINI_FALLBACK_MODELS
    ? process.env.GEMINI_FALLBACK_MODELS.split(',').map((m) => m.trim()).filter(Boolean)
    : ['gemini-3.5-flash-lite', 'gemini-3.6-flash'];

  return [...new Set([primary, ...fallbackEnv])];
}

function getRetryDelayMs(err, attempt = 0) {
  const detailDelay = err?.errorDetails
    ?.find((detail) => detail?.['@type'] === 'type.googleapis.com/google.rpc.RetryInfo')
    ?.retryDelay;

  const delayText = detailDelay || (err?.message || '').match(/retryDelay":"([^"]+)"/)?.[1];
  const seconds = delayText?.match(/^(\d+(?:\.\d+)?)s$/)?.[1];
  if (seconds) return Math.ceil(Number.parseFloat(seconds) * 1000);

  const retryInSeconds = (err?.message || '').match(/retry in (\d+(?:\.\d+)?)s/i)?.[1];
  if (retryInSeconds) return Math.ceil(Number.parseFloat(retryInSeconds) * 1000);

  if (isTransientError(err) && !isQuotaError(err)) {
    const baseMs = readPositiveInt(process.env.GEMINI_TRANSIENT_RETRY_MS, 2000);
    return baseMs * (attempt + 1);
  }

  return readPositiveInt(process.env.GEMINI_RETRY_DELAY_MS, 15000);
}

async function runWithGeminiRateLimit(task) {
  const minDelayMs = readPositiveInt(process.env.GEMINI_MIN_DELAY_MS, 1500);

  const run = async () => {
    const waitMs = Math.max(0, minDelayMs - (Date.now() - lastGeminiRequestAt));
    if (waitMs > 0) await sleep(waitMs);
    lastGeminiRequestAt = Date.now();
    return task();
  };

  const queued = geminiQueue.then(run, run);
  geminiQueue = queued.catch(() => {});
  return queued;
}

async function classifyEmail(email, options = {}) {
  const now = new Date();
  const todayStr = now.toLocaleDateString('en-IN', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'Asia/Kolkata'
  });

  const prompt = `
You are an AI assistant that triages emails for a busy professional.
Today's date is: ${todayStr} (India, IST timezone).
Analyze this email and respond ONLY with valid JSON, no extra text, no markdown fences.

Email:
From: ${email.from}
Subject: ${email.subject}
Content: ${email.snippet}

Respond in this exact JSON shape:
{
  "category": "important" | "meeting_request" | "newsletter" | "spam" | "normal",
  "summary": "one line summary of the email",
  "suggested_action": "reply" | "schedule_meeting" | "ignore" | "notify_user",
  "confidence": 0.0 to 1.0,
  "requires_approval": true | false,
  "meeting_date": "YYYY-MM-DD or null if not a meeting request",
  "meeting_time": "HH:MM in 24-hour format or null if not specified or not a meeting request",
  "meeting_duration_minutes": 30
}

Rules:
- "meeting_request" if it asks to schedule/reschedule a call or meeting
- Calculate meeting_date based on today's date and relative terms like "tomorrow", "next Monday", "Friday", etc.
- If no specific time is mentioned but it's a meeting request, default meeting_time to "15:00"
- If no duration is mentioned, default meeting_duration_minutes to 30
- "requires_approval" true for anything that needs a reply sent or a calendar event created
- "requires_approval" false for newsletters/spam/informational emails
`;

  const models = getModelCandidates();
  const retriesPerModel = readPositiveInt(process.env.GEMINI_MAX_RETRIES, 1);
  let result;
  let lastError;

  outer: for (let mIdx = 0; mIdx < models.length; mIdx += 1) {
    const modelName = models[mIdx];
    const model = genAI.getGenerativeModel({ model: modelName });

    for (let attempt = 0; attempt <= retriesPerModel; attempt += 1) {
      try {
        result = await runWithGeminiRateLimit(() => model.generateContent(prompt));
        break outer;
      } catch (err) {
        lastError = err;
        const retryable = isQuotaError(err) || isTransientError(err);
        if (!retryable) throw err;

        const is404 = err?.status === 404 || /\b404\b/.test(err?.message || '');
        const canRetrySameModel = !is404 && attempt < retriesPerModel;

        if (canRetrySameModel) {
          const delayMs = getRetryDelayMs(err, attempt);
          if (typeof options.onRetry === 'function') {
            options.onRetry(delayMs, attempt + 1, retriesPerModel, {
              model: modelName,
              reason: isQuotaError(err) ? 'quota' : 'unavailable'
            });
          }
          await sleep(delayMs);
          continue;
        }

        const nextModel = models[mIdx + 1];
        if (nextModel) {
          if (typeof options.onRetry === 'function') {
            options.onRetry(500, 1, retriesPerModel, {
              model: modelName,
              nextModel,
              reason: 'fallback'
            });
          }
          await sleep(500);
          break;
        }

        throw lastError;
      }
    }
  }

  if (!result) {
    throw lastError || new Error('Gemini classification failed');
  }

  const text = result.response.text().replace(/```json|```/g, '').trim();

  try {
    return JSON.parse(text);
  } catch {
    console.error('Failed to parse Gemini response:', text);
    return {
      category: 'normal',
      summary: email.snippet,
      suggested_action: 'notify_user',
      confidence: 0,
      requires_approval: true,
      meeting_date: null,
      meeting_time: null,
      meeting_duration_minutes: 30
    };
  }
}

module.exports = { classifyEmail, isQuotaError, isTransientError, getModelCandidates };

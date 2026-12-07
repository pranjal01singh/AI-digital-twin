const { google } = require('googleapis');
const User = require('../models/User');

function pad(n) {
  return String(n).padStart(2, '0');
}

function toISTString(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:00+05:30`;
}

function extractEmail(fromHeader) {
  const match = (fromHeader || '').match(/<(.+)>/);
  return match ? match[1] : String(fromHeader || '').trim();
}

async function createMeetingEvent(userId, record) {
  const user = await User.findById(userId);
  if (!user) throw new Error('User not found');

  const auth = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );
  auth.setCredentials(user.tokens);

  const calendar = google.calendar({ version: 'v3', auth });

  let startTime;
  if (record.meetingDate && record.meetingTime) {
    const [year, month, day] = record.meetingDate.split('-').map(Number);
    const [hour, minute] = record.meetingTime.split(':').map(Number);
    startTime = new Date(year, month - 1, day, hour, minute, 0, 0);
  } else {
    startTime = new Date();
    startTime.setDate(startTime.getDate() + 1);
    startTime.setHours(15, 0, 0, 0);
  }

  const durationMinutes = record.meetingDurationMinutes || 30;
  const endTime = new Date(startTime.getTime() + durationMinutes * 60 * 1000);

  const event = {
    summary: record.subject,
    description: `Auto-scheduled by AI Digital Twin.\n\nOriginal email: ${record.snippet}`,
    start: {
      dateTime: toISTString(startTime),
      timeZone: 'Asia/Kolkata'
    },
    end: {
      dateTime: toISTString(endTime),
      timeZone: 'Asia/Kolkata'
    },
    attendees: [
      { email: extractEmail(record.from) }
    ],
    conferenceData: {
      createRequest: {
        requestId: `${record._id}-${Date.now()}`,
        conferenceSolutionKey: { type: 'hangoutsMeet' }
      }
    }
  };

  const result = await calendar.events.insert({
    calendarId: 'primary',
    resource: event,
    conferenceDataVersion: 1,
    sendUpdates: 'all'
  });

  return result.data;
}

module.exports = { createMeetingEvent };

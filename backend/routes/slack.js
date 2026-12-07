const express = require('express');
const router = express.Router();
const ActionHistory = require('../models/ActionHistory');
const { createMeetingEvent } = require('../services/calendarService');

router.post('/actions', express.urlencoded({ extended: true }), async (req, res) => {
  res.status(200).send();

  try {
    if (!req.body.payload) {
      console.error('Slack action error: missing payload');
      return;
    }

    const payload = JSON.parse(req.body.payload);
    const action = payload.actions?.[0];
    const actionId = action?.action_id;
    const historyId = action?.value;

    if (!actionId || !historyId) {
      console.error('Slack action error: missing action_id or value');
      return;
    }

    if (actionId === 'approve') {
      const record = await ActionHistory.findOneAndUpdate(
        {
          _id: historyId,
          status: { $nin: ['approved', 'rejected'] }
        },
        { status: 'approved' },
        { returnDocument: 'after' }
      );

      if (!record) {
        console.log(`Already processed or not found, skipping: ${historyId}`);
        return;
      }

      console.log(`Approved: ${record.subject}`);

      if (record.suggestedAction === 'schedule_meeting') {
        try {
          const event = await createMeetingEvent(record.userId, record);
          record.meetLink = event.hangoutLink || '';
          await record.save();
          console.log(`Calendar event created: ${event.htmlLink}, Meet link: ${event.hangoutLink}`);
        } catch (calErr) {
          console.error('Calendar event creation failed:', calErr.message);
        }
      }

      return;
    }

    if (actionId === 'reject') {
      const record = await ActionHistory.findOneAndUpdate(
        {
          _id: historyId,
          status: { $nin: ['approved', 'rejected'] }
        },
        { status: 'rejected' },
        { returnDocument: 'after' }
      );

      if (!record) {
        console.log(`Already processed or not found, skipping: ${historyId}`);
        return;
      }

      console.log(`Rejected: ${record.subject}`);
      return;
    }

    console.error(`Slack action error: unknown action_id ${actionId}`);
  } catch (err) {
    console.error('Slack action error:', err);
  }
});

module.exports = router;

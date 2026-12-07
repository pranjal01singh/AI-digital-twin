const axios = require('axios');

async function sendApprovalMessage(record) {
  if (!process.env.SLACK_BOT_TOKEN) {
    throw new Error('SLACK_BOT_TOKEN is missing in .env');
  }

  const message = {
    channel: process.env.SLACK_APPROVAL_CHANNEL,
    text: `New email needs your approval: ${record.subject}`,
    blocks: [
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `*New ${record.category.replace('_', ' ')}*\n*From:* ${record.from}\n*Subject:* ${record.subject}\n\n*Summary:* ${record.summary}\n*Suggested action:* ${record.suggestedAction}`
        }
      },
      {
        type: 'actions',
        elements: [
          {
            type: 'button',
            text: { type: 'plain_text', text: 'Approve' },
            style: 'primary',
            action_id: 'approve',
            value: record._id.toString()
          },
          {
            type: 'button',
            text: { type: 'plain_text', text: 'Reject' },
            style: 'danger',
            action_id: 'reject',
            value: record._id.toString()
          }
        ]
      }
    ]
  };

  const response = await axios.post('https://slack.com/api/chat.postMessage', message, {
    headers: {
      Authorization: `Bearer ${process.env.SLACK_BOT_TOKEN}`,
      'Content-Type': 'application/json'
    }
  });

  if (!response.data?.ok) {
    const slackError = response.data?.error || 'Slack API request failed';
    if (slackError === 'channel_not_found') {
      throw new Error('Slack channel not found. Check SLACK_APPROVAL_CHANNEL and add the bot to that channel.');
    }
    throw new Error(slackError);
  }
}

module.exports = { sendApprovalMessage };

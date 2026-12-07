require('dotenv').config({ quiet: true });
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const authRoutes = require('./routes/auth');
const emailRoutes = require('./routes/emails');
const slackRoutes = require('./routes/slack');
const n8nRoutes = require('./routes/n8n');

const app = express();

app.use(cors());
app.use(express.json());

// Ensure MongoDB is connected in serverless/Vercel invocations where startServer() is not called
app.use(async (req, res, next) => {
  if (req.path === '/' || process.env.SKIP_DB_CONNECT === '1') {
    return next();
  }
  try {
    await connectDB();
    next();
  } catch (err) {
    console.error('Database connection middleware error:', err.message);
    res.status(500).json({ error: 'Database connection failed' });
  }
});

app.use('/auth', authRoutes);
app.use('/emails', emailRoutes);
app.use('/slack', slackRoutes);
app.use('/n8n', n8nRoutes);  // n8n webhook endpoints

app.get('/', (req, res) => {
  res.send('AI Digital Twin backend is running');
});

const PORT = process.env.PORT || 5000;

function startAutoTriageScheduler() {
  // Helper to fetch emails for the currently active user ONLY
  const runActiveUserTriage = async (reason) => {
    try {
      const User = require('./models/User');
      // Find ONLY the currently logged-in active user with Google connected
      const activeUser = await User.findOne({
        isCurrentActive: true,
        'tokens.access_token': { $exists: true, $ne: null }
      });

      if (!activeUser) {
        console.log(`[Auto-Triage] ℹ️ [${reason}] No active logged-in user with Google connected. Skipping email fetch.`);
        return;
      }

      console.log(`\n[Auto-Triage] 🚀 [${reason}] Fetching emails ONLY for active user: ${activeUser.email}...`);
      const result = await n8nRoutes.triageUser(activeUser, process.env.EMAILS_PER_CYCLE || 5);
      console.log(`[Auto-Triage] ✅ [${reason}] Completed for ${activeUser.email}: ${result.processed} processed, ${result.skipped} skipped, ${result.errors.length} errors.\n`);
    } catch (err) {
      console.warn(`[Auto-Triage] [${reason}] Note:`, err.message);
    }
  };

  // 1. Run immediately on project start (after 3 seconds) for the active user
  setTimeout(() => runActiveUserTriage('Startup'), 3000);

  // 2. Automatically repeat every 30 minutes in background for the active user
  const THIRTY_MINUTES_MS = 30 * 60 * 1000;
  setInterval(() => runActiveUserTriage('30-Min Schedule'), THIRTY_MINUTES_MS);
}

async function startServer() {
  await connectDB();
  const server = app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    startAutoTriageScheduler();
  });
  server.on('error', (err) => {
    console.error('Server listen failed:', err.message);
    process.exit(1);
  });
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error('Server startup failed:', err.message);
    process.exit(1);
  });
}

module.exports = app;

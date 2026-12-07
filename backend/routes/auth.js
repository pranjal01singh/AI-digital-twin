const crypto = require("crypto");
const express = require("express");
const jwt = require("jsonwebtoken");
const { google } = require("googleapis");
const User = require("../models/User");

const router = express.Router();
const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";

const oauth2Client = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  process.env.GOOGLE_REDIRECT_URI,
);

const SCOPES = [
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/gmail.send",
  "https://www.googleapis.com/auth/calendar",
  "profile",
  "email",
];

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function createToken(user) {
  return jwt.sign(
    { userId: user._id, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: "7d" },
  );
}

function hashValue(value) {
  return crypto
    .createHmac("sha256", process.env.JWT_SECRET || "dev-secret")
    .update(String(value))
    .digest("hex");
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const key = crypto.pbkdf2Sync(password, salt, 120000, 64, "sha512").toString("hex");
  return `${salt}:${key}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(":")) return false;
  const [salt, key] = storedHash.split(":");
  const candidate = crypto.pbkdf2Sync(password, salt, 120000, 64, "sha512").toString("hex");
  return crypto.timingSafeEqual(Buffer.from(key, "hex"), Buffer.from(candidate, "hex"));
}

function generateOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

async function sendOtpEmail(email, otp) {
  const smtpHost = process.env.SMTP_HOST || (process.env.GMAIL ? "smtp.gmail.com" : null);
  const smtpPort = Number(process.env.SMTP_PORT || 465);
  const smtpUser = process.env.SMTP_USER || process.env.GMAIL;
  const smtpPass = process.env.SMTP_PASS || process.env.PASSWORD;

  if (!smtpHost || !smtpUser || !smtpPass) {
    console.log(`[Auth] SMTP not configured. Registration OTP for ${email}: ${otp}`);
    return { delivered: false };
  }

  const nodemailer = require("nodemailer");
  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpPort === 465,
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });

  const info = await transporter.sendMail({
    from: process.env.SMTP_FROM || `"Digital Twin" <${smtpUser}>`,
    replyTo: smtpUser,
    to: email,
    subject: "Your Digital Twin verification code",
    text: `Your Digital Twin verification code is ${otp}. It expires in 10 minutes.`,
    html: `
      <div style="font-family: sans-serif; max-width: 500px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 20px; background-color: #031c20; color: white;">
        <h2 style="color: #00f5ff; text-align: center; font-size: 24px; font-weight: 800; margin-bottom: 20px;">Digital Twin Verification</h2>
        <p style="font-size: 16px; line-height: 1.6; color: #cbd5e1;">Hello,</p>
        <p style="font-size: 16px; line-height: 1.6; color: #cbd5e1;">Thank you for registering. Please use the following One-Time Password (OTP) to complete your registration. This code is valid for 10 minutes:</p>
        <div style="text-align: center; margin: 30px 0;">
          <span style="font-size: 32px; font-weight: bold; letter-spacing: 5px; background: #062b30; padding: 12px 24px; border-radius: 12px; color: #4cff8f; border: 1px solid #4cff8f; display: inline-block;">${otp}</span>
        </div>
        <p style="color: #94a3b8; font-size: 14px; text-align: center; margin-top: 30px;">If you didn't request this, you can safely ignore this email.</p>
      </div>
    `,
  });

  if (info.rejected && info.rejected.length > 0) {
    throw new Error(`Email rejected by mail server for ${info.rejected.join(", ")}`);
  }

  console.log(`[Auth] OTP email sent to ${email} (messageId: ${info.messageId})`);
  return { delivered: true };
}

router.post("/register/request-otp", async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    const password = String(req.body.password || "");
    const confirmPassword = String(req.body.confirmPassword || "");
    const email = normalizeEmail(req.body.email);

    if (!name || !email || !password || !confirmPassword) {
      return res.status(400).json({ message: "All fields are required" });
    }

    if (password.length < 8) {
      return res.status(400).json({ message: "Password must be at least 8 characters" });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({ message: "Passwords do not match" });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser?.passwordHash && existingUser.emailVerified) {
      return res.status(409).json({ message: "Email is already registered" });
    }

    const otp = generateOtp();
    const user = await User.findOneAndUpdate(
      { email },
      {
        email,
        name,
        passwordHash: hashPassword(password),
        emailVerified: false,
        emailOtp: {
          hash: hashValue(otp),
          expiresAt: new Date(Date.now() + 10 * 60 * 1000),
        },
      },
      { upsert: true, returnDocument: "after" },
    );

    const emailResult = await sendOtpEmail(user.email, otp);
    res.json({
      message: emailResult.delivered
        ? "OTP sent to your email. Please check your Inbox and Spam/Junk folder."
        : "OTP generated. Configure SMTP to send emails.",
      email: user.email,
      devOtp: emailResult.delivered ? undefined : otp,
    });
  } catch (err) {
    console.error("[Auth] /register/request-otp error:", err);
    res.status(502).json({
      message: err.message
        ? `Could not send OTP email: ${err.message}`
        : "Failed to send verification OTP. Please try again.",
    });
  }
});

router.post("/register/verify-otp", async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const otp = String(req.body.otp || "").trim();

    if (!email || !otp) {
      return res.status(400).json({ message: "Email and OTP are required" });
    }

    const user = await User.findOne({ email });
    if (!user || !user.emailOtp?.hash || !user.emailOtp?.expiresAt) {
      return res.status(400).json({ message: "Please request a new OTP" });
    }

    if (user.emailOtp.expiresAt.getTime() < Date.now()) {
      return res.status(400).json({ message: "OTP expired. Please request a new OTP" });
    }

    if (user.emailOtp.hash !== hashValue(otp)) {
      return res.status(400).json({ message: "Invalid OTP" });
    }

    user.emailVerified = true;
    user.emailOtp = undefined;
    await user.save();

    res.json({
      message: "Registration complete",
      token: createToken(user),
      user: { name: user.name, email: user.email },
    });
  } catch (err) {
    console.error("[Auth] /register/verify-otp error:", err);
    res.status(500).json({ message: err.message || "OTP verification failed" });
  }
});

router.post("/login", async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const password = String(req.body.password || "");

    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const user = await User.findOne({ email });
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    if (!user.emailVerified) {
      return res.status(403).json({ message: "Please verify your email before login" });
    }

    // If user has connected Google, trigger immediate triage in background
    if (user.tokens && (user.tokens.access_token || user.tokens.refresh_token)) {
      try {
        const n8nRoutes = require('./n8n');
        console.log(`[Auto-Triage] 🚀 User logged in: ${user.email} - running background mail fetch...`);
        n8nRoutes.triageUser(user, 5).then((r) => {
          console.log(`[Auto-Triage] ✅ Login fetch complete for ${user.email}: ${r.processed} processed, ${r.skipped} skipped.`);
        }).catch(err => {
          console.warn(`[Auto-Triage] Login fetch note for ${user.email}:`, err.message);
        });
      } catch {
        // non-fatal
      }
    }

    // Mark as current active user
    await User.updateMany({ _id: { $ne: user._id } }, { isCurrentActive: false });
    user.isCurrentActive = true;
    user.lastLoginAt = new Date();
    await user.save();

    console.log(`[Auth] User logged in: ${user.email}`);

    res.json({
      message: "Login successful",
      token: createToken(user),
      user: { name: user.name, email: user.email },
    });
  } catch (err) {
    console.error("[Auth] /login error:", err);
    res.status(500).json({ message: err.message || "Login failed" });
  }
});

const authMiddleware = require("../middleware/authMiddleware");

router.post("/logout", authMiddleware, async (req, res) => {
  try {
    const { cancelUserTriage } = require("../services/triageService");
    const user = await User.findByIdAndUpdate(
      req.userId,
      { isCurrentActive: false },
      { returnDocument: "after" }
    );
    cancelUserTriage(req.userId);
    console.log(`[Auth] User logged out: ${user?.email || req.userId}`);
    res.json({ success: true, message: "Logged out successfully" });
  } catch (err) {
    console.error("[Auth] /logout error:", err.message);
    res.status(500).json({ message: "Logout failed" });
  }
});

router.get("/me", authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    // Keep active status fresh
    if (!user.isCurrentActive) {
      await User.updateMany({ _id: { $ne: user._id } }, { isCurrentActive: false });
      user.isCurrentActive = true;
      user.lastLoginAt = new Date();
      await user.save();
    }

    const hasGoogleTokens = Boolean(user.tokens && (user.tokens.access_token || user.tokens.refresh_token));

    res.json({
      user: {
        id: user._id,
        email: user.email,
        name: user.name || user.email.split("@")[0],
        googleConnected: hasGoogleTokens,
        hasSlack: Boolean(process.env.SLACK_BOT_TOKEN),
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    console.error("Error fetching user profile:", err);
    res.status(500).json({ error: "Failed to fetch user profile" });
  }
});

function getRedirectUri(req) {
  const envUri = process.env.GOOGLE_REDIRECT_URI || "http://localhost:5000/auth/google/callback";
  if (!req) return envUri;

  const host = req.get("host") || "";
  if (host.includes("localhost")) {
    return envUri.replace("127.0.0.1", "localhost");
  } else if (host.includes("127.0.0.1")) {
    return envUri.replace("localhost", "127.0.0.1");
  }
  return envUri;
}

function createOAuthClient(req) {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    getRedirectUri(req)
  );
}

router.get("/google", (req, res) => {
  if (
    !process.env.GOOGLE_CLIENT_ID ||
    !process.env.GOOGLE_CLIENT_SECRET
  ) {
    return res.status(500).send("Google OAuth env variables are missing");
  }

  const client = createOAuthClient(req);
  const { token, redirect } = req.query;

  const url = client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent select_account",
    include_granted_scopes: true,
    scope: SCOPES,
    state: token ? JSON.stringify({ token, redirect }) : undefined,
  });
  res.redirect(url);
});

router.get("/google/callback", async (req, res) => {
  const { code, state } = req.query;
  if (!code) {
    return res.status(400).send("Missing Google OAuth code");
  }

  try {
    const client = createOAuthClient(req);
    const { tokens } = await client.getToken(code);
    client.setCredentials(tokens);

    const oauth2 = google.oauth2({ version: "v2", auth: client });
    const { data: profile } = await oauth2.userinfo.get();
    const profileEmail = normalizeEmail(profile.email);

    let loggedInUserId = null;
    if (state) {
      try {
        const parsedState = JSON.parse(state);
        if (parsedState.token) {
          const decoded = jwt.verify(parsedState.token, process.env.JWT_SECRET);
          loggedInUserId = decoded.userId;
        }
      } catch (stateErr) {
        console.warn("Could not decode state JWT:", stateErr.message);
      }
    }

    let user;
    if (loggedInUserId) {
      user = await User.findById(loggedInUserId);
    }
    if (!user) {
      user = await User.findOne({ email: profileEmail });
    }

    const savedTokens = {
      ...(user?.tokens?.toObject?.() || user?.tokens || {}),
      ...tokens,
    };

    if (user) {
      user.googleId = profile.id;
      user.tokens = savedTokens;
      user.emailVerified = true;
      if (!user.name) user.name = profile.name;
      await user.save();
    } else {
      user = await User.create({
        googleId: profile.id,
        email: profileEmail,
        name: profile.name,
        emailVerified: true,
        tokens: savedTokens,
      });
    }

    // Set as current active user
    await User.updateMany({ _id: { $ne: user._id } }, { isCurrentActive: false });
    user.isCurrentActive = true;
    user.lastLoginAt = new Date();
    await user.save();

    console.log(`[Auth] User logged in (Google OAuth): ${user.email}`);

    // Auto-triage in background for this connected user
    try {
      const n8nRoutes = require('./n8n');
      console.log(`[Auto-Triage] 🚀 Triggering immediate mail fetch for connected user: ${user.email}`);
      n8nRoutes.triageUser(user, 5).then((res) => {
        console.log(`[Auto-Triage] ✅ Initial fetch complete for ${user.email}: ${res.processed} processed, ${res.skipped} skipped, ${res.errors.length} errors.`);
      }).catch(err => {
        console.warn(`[Auto-Triage] Initial fetch note for ${user.email}:`, err.message);
      });
    } catch (triageErr) {
      console.warn('[Auto-Triage] Could not start background triage:', triageErr.message);
    }

    const token = createToken(user);
    const targetClientUrl = (req.get("host") || "").includes("localhost")
      ? (process.env.CLIENT_URL || "http://localhost:5173").replace("127.0.0.1", "localhost")
      : (process.env.CLIENT_URL || "http://127.0.0.1:5173");

    res.redirect(`${targetClientUrl}/auth/success?token=${token}`);
  } catch (err) {
    console.error("OAuth error:", err);
    const targetClientUrl = (req.get("host") || "").includes("localhost")
      ? (process.env.CLIENT_URL || "http://localhost:5173").replace("127.0.0.1", "localhost")
      : (process.env.CLIENT_URL || "http://127.0.0.1:5173");
    res.redirect(`${targetClientUrl}/login?error=${encodeURIComponent(err.message || 'Authentication failed')}`);
  }
});

module.exports = router;

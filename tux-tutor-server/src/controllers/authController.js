const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const passport = require('../config/passport');
const { generateAndStoreOtp, removeOtpRecord, verifyAndConsumeOtp, COOLDOWN_SECONDS } = require('../services/otpService');
const { sendOtpEmail, sendPasswordResetEmail } = require('../services/emailService');
const { verifyGoogleIdToken } = require('../services/googleTokenService');
const prisma = require('../../db');
const { recordLoginAttempt, recordSignupSuccess, logger } = require('../utils/logger');
const { createUserWithUniqueUsername } = require('../utils/username');
const { JWT_SECRET, FRONTEND_URL } = require('../config/env');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Serializes a Prisma User record for auth responses with resolved display name.
 */
function buildAuthUser(user) {
  const savedName = user.displayName?.trim() || null;
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    displayName: savedName,
    name: savedName,
    xp: user.xp,
    level: user.level,
    streak: user.streak,
    streakFreezes: user.streakFreezes ?? 0,
    createdAt: user.createdAt,
  };
}

/**
 * Session-invalidation tag: the last 10 characters of the user's current
 * bcrypt hash (or 'oauth' for password-less accounts). When the password is
 * changed or reset, previously issued tokens no longer match and are rejected
 * by requireAuth — stolen sessions cannot outlive a password change.
 */
function passwordTag(user) {
  return user.password ? user.password.slice(-10) : 'oauth';
}

/**
 * Signs a JWT containing the user's identity and optional displayName.
 */
function signAuthToken(user, expiresIn) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      username: user.username,
      displayName: user.displayName?.trim() || null,
      pv: passwordTag(user),
    },
    JWT_SECRET,
    { expiresIn }
  );
}

/**
 * POST /api/auth/login and POST /auth/login
 * Password-based sign in.
 * Supports "Remember Me":
 *  - rememberMe === true  => JWT expires in 30 days
 *  - rememberMe === false => JWT expires in 15 minutes
 * Logs all failed attempts to DB (LoginLog) and Winston auth.log. Never logs password.
 */
async function login(req, res) {
  // req.ip respects Express `trust proxy`; never parse spoofable headers manually.
  const clientIp = req.ip || req.socket?.remoteAddress || 'unknown';
  const { email, password, rememberMe } = req.body;

  try {
    if (!email || !EMAIL_REGEX.test(email.trim())) {
      await recordLoginAttempt({
        email: email || 'invalid',
        ipAddress: clientIp,
        success: false,
        reason: 'Invalid email format',
      });
      return res.status(400).json({
        success: false,
        error: 'Please enter a valid email address.',
      });
    }

    if (!password) {
      await recordLoginAttempt({
        email: email.trim().toLowerCase(),
        ipAddress: clientIp,
        success: false,
        reason: 'Password missing',
      });
      return res.status(400).json({
        success: false,
        error: 'Please enter your password.',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Check if user exists
    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user) {
      await recordLoginAttempt({
        email: normalizedEmail,
        ipAddress: clientIp,
        success: false,
        reason: 'User account not found',
      });
      return res.status(401).json({
        success: false,
        code: 'INVALID_CREDENTIALS',
        error: 'No account found with this email. Please sign up to get started.',
      });
    }

    // Verify password using bcrypt (guard against null password if OAuth-only user)
    if (!user.password) {
      const isGoogle = Boolean(user.googleId);
      const isGithub = Boolean(user.githubId);

      let providerName = 'Google';
      if (isGithub && !isGoogle) {
        providerName = 'GitHub';
      } else if (isGoogle && isGithub) {
        providerName = 'Google or GitHub';
      } else if (!isGoogle && !isGithub) {
        providerName = null;
      }

      await recordLoginAttempt({
        email: normalizedEmail,
        ipAddress: clientIp,
        success: false,
        reason: providerName ? `Account registered via ${providerName} (password not set)` : 'Password not set',
      });

      return res.status(401).json({
        success: false,
        code: 'OAUTH_REQUIRED',
        provider: isGoogle ? 'google' : isGithub ? 'github' : 'oauth',
        error: providerName
          ? `This account was created with ${providerName}. Please click "Continue with ${providerName}" to log in.`
          : 'No password has been set for this account. Please use "Forgot password?" to set a password.',
      });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      await recordLoginAttempt({
        email: normalizedEmail,
        ipAddress: clientIp,
        success: false,
        reason: 'Incorrect password',
      });
      return res.status(401).json({
        success: false,
        code: 'INVALID_CREDENTIALS',
        error: 'Incorrect password. Please check your credentials and try again.',
      });
    }

    // Login successful — record log
    await recordLoginAttempt({
      email: normalizedEmail,
      ipAddress: clientIp,
      success: true,
    });

    // Determine JWT Expiry based on Remember Me
    const isRemembered = rememberMe === true || rememberMe === 'true';
    const expiresIn = isRemembered ? '30d' : '15m';

    // Issue JWT
    const token = signAuthToken(user, expiresIn);

    return res.status(200).json({
      success: true,
      message: 'Signed in successfully.',
      token,
      expiresIn,
      user: buildAuthUser(user),
    });
  } catch (err) {
    logger.error('Unexpected error during login process', { error: err.message, email });
    return res.status(500).json({
      success: false,
      error: 'An unexpected error occurred during login. Please try again.',
    });
  }
}

/**
 * POST /api/auth/send-otp
 * Validates email, enforces cooldown, generates hashed OTP, and dispatches via Nodemailer.
 */
async function sendOtp(req, res) {
  let createdOtpId = null;

  try {
    const { email } = req.body;

    if (!email || !EMAIL_REGEX.test(email.trim())) {
      return res.status(400).json({
        success: false,
        error: 'Please provide a valid email address.',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Safety net: check if an account with this email already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existingUser) {
      return res.status(409).json({
        status: 409,
        code: 'EMAIL_ALREADY_EXISTS',
        message: 'An account with this email already exists.',
      });
    }

    // 1. Generate secure OTP & save hash to DB
    const { otp, expiresAt, otpId } = await generateAndStoreOtp(normalizedEmail);
    createdOtpId = otpId;

    // 2. Dispatch via transactional email
    try {
      await sendOtpEmail({ to: normalizedEmail, otp });
    } catch (emailError) {
      // If delivery fails, remove the OTP record so the user is NOT stuck with a 60s cooldown lock!
      await removeOtpRecord(createdOtpId);

      console.error('[sendOtp] Email dispatch failure:', emailError.message);
      return res.status(emailError.statusCode || 502).json({
        success: false,
        error: emailError.message || 'Failed to send verification email. Please check your email configuration.',
      });
    }

    // Generic response — NEVER return the OTP value in the response
    return res.status(200).json({
      success: true,
      message: 'Verification code sent to your email. It will expire in 5 minutes.',
      cooldownSeconds: COOLDOWN_SECONDS,
      expiresAt,
    });
  } catch (err) {
    console.error('[sendOtp Error]:', err.message);

    const statusCode = err.statusCode || 500;
    return res.status(statusCode).json({
      success: false,
      error:
        statusCode >= 500
          ? 'An unexpected error occurred while sending verification code.'
          : err.message || 'Could not send verification code.',
      retryAfter: err.retryAfter,
    });
  }
}

/**
 * POST /api/auth/verify-otp
 * Verifies OTP securely, registers or authenticates user, and issues JWT.
 */
async function verifyOtp(req, res) {
  try {
    const { email, otp, password, displayName, name } = req.body;

    if (!email || !EMAIL_REGEX.test(email.trim())) {
      return res.status(400).json({
        success: false,
        error: 'Please provide a valid email address.',
      });
    }

    if (!otp || typeof otp !== 'string' || !/^\d{6}$/.test(otp.trim())) {
      return res.status(400).json({
        success: false,
        error: 'Please provide a valid 6-digit verification code.',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Verify OTP and create/authenticate user
    const { user, isNewUser } = await verifyAndConsumeOtp({
      email: normalizedEmail,
      otp: otp.trim(),
      password,
      displayName: displayName || name,
    });

    if (isNewUser) {
      const clientIp = req.ip || req.socket?.remoteAddress || 'unknown';
      await recordSignupSuccess({
        email: user.email,
        username: user.username,
        ipAddress: clientIp,
      });
    }

    // Generate JWT
    const token = signAuthToken(user, '7d');
    const authUser = buildAuthUser(user);
    const hasSavedName = Boolean(authUser.name);

    return res.status(200).json({
      success: true,
      message: isNewUser ? 'Welcome to Tux Tutor! Account created.' : 'Welcome back! Signed in successfully.',
      token,
      needsNameSetup: !hasSavedName,
      redirectTo: hasSavedName ? '/dashboard' : '/onboarding/name',
      user: authUser,
    });
  } catch (err) {
    console.error('[verifyOtp Error]:', err.message);

    const statusCode = err.statusCode || 400;
    return res.status(statusCode).json({
      success: false,
      error: err.message || 'Verification failed. Please try again.',
    });
  }
}

/**
 * GET /api/auth/me
 * Retrieves authenticated user data using verified JWT.
 */
async function getMe(req, res) {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        username: true,
        email: true,
        displayName: true,
        xp: true,
        level: true,
        streak: true,
        createdAt: true,
      },
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User not found.',
      });
    }

    return res.json({
      success: true,
      user: buildAuthUser(user),
    });
  } catch {
    return res.status(500).json({
      success: false,
      error: 'Failed to retrieve profile.',
    });
  }
}

/**
 * POST /api/auth/check-email
 * Checks if an email exists in the database.
 * Handles case-insensitivity, whitespace trimming, and unverified account detection.
 */
async function checkEmail(req, res) {
  try {
    const { email } = req.body;

    if (!email || typeof email !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'Please enter an email address.',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    if (!EMAIL_REGEX.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        error: 'Please enter a valid email address.',
      });
    }

    // 1. Check if user already exists in User table
    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existingUser) {
      return res.status(200).json({
        exists: true,
        isUnverified: false,
        status: 'EXISTS',
        message: 'An account with this email already exists.',
      });
    }

    // 2. Check if an unverified registration exists (unconsumed Otp record within last 24h)
    const pendingOtp = await prisma.otp.findFirst({
      where: {
        email: normalizedEmail,
        consumedAt: null,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (pendingOtp) {
      const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
      if (pendingOtp.createdAt > oneDayAgo) {
        return res.status(200).json({
          exists: true,
          isUnverified: true,
          status: 'UNVERIFIED',
          message: 'You started signing up before. Complete verification.',
        });
      }
    }

    // 3. Email is available for new registration
    return res.status(200).json({
      exists: false,
      isUnverified: false,
      status: 'AVAILABLE',
      message: 'Email is available.',
    });
  } catch (err) {
    console.error('[checkEmail Error]:', err.message);
    return res.status(500).json({
      success: false,
      error: 'Could not verify email. Please try again.',
    });
  }
}

/**
 * POST /api/auth/forgot-password
 * Generates a unique 15-minute password reset token and sends the reset link via email.
 */
async function forgotPassword(req, res) {
  try {
    const { email } = req.body;

    if (!email || !EMAIL_REGEX.test(email.trim())) {
      return res.status(400).json({
        success: false,
        error: 'Please enter a valid email address.',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Verify account exists
    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    // Anti-enumeration: always answer identically whether or not the account
    // exists, and only do the (slightly expensive) work for real accounts.
    const genericMessage = 'If an account exists for this email, a reset link has been sent — check your inbox. The link expires in 15 minutes.';
    if (!user) {
      return res.status(200).json({ success: true, message: genericMessage });
    }

    // Invalidate existing reset tokens for this user
    await prisma.passwordResetToken.deleteMany({
      where: { userId: user.id },
    });

    // Generate cryptographically secure random token (UUID or 32-byte hex)
    const rawToken = crypto.randomBytes(32).toString('hex');
    // Store only a SHA-256 digest — a DB leak must not yield usable tokens.
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes expiry

    // Save token to database
    await prisma.passwordResetToken.create({
      data: {
        token: tokenHash,
        userId: user.id,
        expiresAt,
      },
    });

    // Construct reset link: https://tuxtutor.com/reset-password?token=<token> or local dev URL
    const clientBaseUrl = FRONTEND_URL;
    const resetLink = `${clientBaseUrl}/reset-password?token=${rawToken}`;

    logger.info('Password reset link generated', { userId: user.id });

    // Dispatch email
    try {
      await sendPasswordResetEmail({
        to: user.email,
        resetLink,
      });
    } catch (mailErr) {
      logger.warn('Password reset email dispatch failed', { userId: user.id, error: mailErr.message });
      // Never log the reset link itself — it is bearer secret material.
    }

    return res.status(200).json({
      success: true,
      message: genericMessage,
    });
  } catch (err) {
    console.error('[forgotPassword Error]:', err.message);
    return res.status(500).json({
      success: false,
      error: 'An unexpected error occurred while processing your request. Please try again.',
    });
  }
}

/**
 * GET /api/auth/verify-reset-token
 * Validates whether the token exists in the database and has not expired.
 */
async function verifyResetToken(req, res) {
  try {
    const { token } = req.query;

    if (!token || typeof token !== 'string' || !token.trim()) {
      return res.status(400).json({
        success: false,
        error: 'Password reset token is missing or invalid.',
      });
    }

    const cleanToken = token.trim();
    // Tokens are stored as SHA-256 digests — hash the presented token to look it up.
    const tokenHash = crypto.createHash('sha256').update(cleanToken).digest('hex');

    const record = await prisma.passwordResetToken.findUnique({
      where: { token: tokenHash },
      include: {
        user: {
          select: { id: true, email: true, username: true },
        },
      },
    });

    if (!record) {
      return res.status(400).json({
        success: false,
        error: 'This password reset link is invalid or has expired.',
      });
    }

    if (record.expiresAt <= new Date()) {
      // Clean up expired token
      await prisma.passwordResetToken.delete({ where: { id: record.id } }).catch(() => {});
      return res.status(400).json({
        success: false,
        error: 'This password reset link has expired. Please request a new one.',
      });
    }

    return res.status(200).json({
      success: true,
      email: record.user.email,
    });
  } catch (err) {
    console.error('[verifyResetToken Error]:', err.message);
    return res.status(500).json({
      success: false,
      error: 'Unable to verify reset token. Please try again.',
    });
  }
}

/**
 * POST /api/auth/reset-password
 * Validates passwords match, checks token validity, ensures new password != current password,
 * hashes new password, updates database, and invalidates token.
 */
async function resetPassword(req, res) {
  try {
    const { token, newPassword, confirmPassword } = req.body;

    if (!token || typeof token !== 'string' || !token.trim()) {
      return res.status(400).json({
        success: false,
        error: 'Password reset token is missing or invalid.',
      });
    }

    if (!newPassword || !confirmPassword) {
      return res.status(400).json({
        success: false,
        error: 'Please enter and confirm your new password.',
      });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        error: 'Confirm password does not match new password.',
      });
    }

    if (newPassword.length < 8 || /\s/.test(newPassword)) {
      return res.status(400).json({
        success: false,
        error: 'Password must be at least 8 characters long without spaces.',
      });
    }

    // Verify token exists and is valid (tokens are stored hashed)
    const cleanToken = token.trim();
    const tokenHash = crypto.createHash('sha256').update(cleanToken).digest('hex');
    const record = await prisma.passwordResetToken.findUnique({
      where: { token: tokenHash },
      include: { user: true },
    });

    if (!record || record.expiresAt <= new Date()) {
      return res.status(400).json({
        success: false,
        error: 'This password reset link is invalid or has expired. Please request a new one.',
      });
    }

    // Check if new password is same as current password using bcrypt (if password was already set)
    if (record.user.password) {
      const isSamePassword = await bcrypt.compare(newPassword, record.user.password);
      if (isSamePassword) {
        return res.status(400).json({
          success: false,
          error: 'Your new password cannot be the same as your current password.',
        });
      }
    }

    // Hash new password
    const newPasswordHash = await bcrypt.hash(newPassword, 10);

    // Update user password
    await prisma.user.update({
      where: { id: record.userId },
      data: { password: newPasswordHash },
    });

    // Invalidate and delete all reset tokens for this user
    await prisma.passwordResetToken.deleteMany({
      where: { userId: record.userId },
    });

    return res.status(200).json({
      success: true,
      message: 'Your password has been successfully reset. Please sign in with your new password.',
    });
  } catch (err) {
    console.error('[resetPassword Error]:', err.message);
    return res.status(500).json({
      success: false,
      error: 'An unexpected error occurred while resetting your password. Please try again.',
    });
  }
}

/**
 * Helper to find or create a user via Google OAuth
 */
async function findOrCreateGoogleUser({ googleId, email, name }) {
  const normalizedEmail = email.trim().toLowerCase();

  // 1. Check if user already exists by googleId or email
  let user = await prisma.user.findFirst({
    where: {
      OR: [
        ...(googleId ? [{ googleId: String(googleId) }] : []),
        { email: normalizedEmail },
      ],
    },
  });

  const cleanName = typeof name === 'string' && name.trim() ? name.trim() : null;

  if (user) {
    // Link googleId and/or backfill missing displayName on existing accounts
    const updateData = {};
    if (googleId && !user.googleId) {
      updateData.googleId = String(googleId);
    }
    if (!user.displayName && cleanName) {
      updateData.displayName = cleanName;
    }
    if (Object.keys(updateData).length > 0) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: updateData,
      });
    }
    return { user, isNew: false };
  }

  // 2. Create new user account automatically (P2002-safe username handling)
  const rawUsername = (name || normalizedEmail.split('@')[0] || `google_${googleId || Date.now()}`)
    .toLowerCase()
    .replace(/[^a-zA-Z0-9_]/g, '_');

  user = await createUserWithUniqueUsername(rawUsername, (username) =>
    prisma.user.create({
      data: {
        username,
        email: normalizedEmail,
        displayName: cleanName,
        googleId: googleId ? String(googleId) : null,
        password: null,
        xp: 0,
        level: 1,
        streak: 0,
      },
    })
  );

  recordSignupSuccess({
    email: user.email,
    username: user.username,
    ipAddress: 'google-oauth',
  });

  return { user, isNew: true };
}

/**
 * POST /api/auth/google
 * Token-based Google Authentication (Google Identity Services / One Tap).
 *
 * SECURITY: the identity MUST come from a signature-verified Google ID token.
 * We never accept client-supplied email/name/googleId fields — trusting those
 * would let anyone take over any account by posting its email address.
 */
async function handleGoogleAuth(req, res) {
  try {
    const { credential } = req.body;

    if (!credential || typeof credential !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'A Google sign-in credential is required.',
      });
    }

    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId || clientId === 'dummy_google_client_id') {
      return res.status(503).json({
        success: false,
        error: 'Google sign-in is not configured on this server.',
      });
    }

    let payload;
    try {
      payload = await verifyGoogleIdToken(credential, clientId);
    } catch (verifyErr) {
      logger.warn('Google credential verification rejected', { error: verifyErr.message });
      return res.status(401).json({
        success: false,
        error: 'Google sign-in could not be verified. Please try again.',
      });
    }

    const { user, isNew } = await findOrCreateGoogleUser({
      googleId: payload.sub,
      email: payload.email,
      name: payload.name || payload.given_name,
    });

    const token = signAuthToken(user, '7d');
    const authUser = buildAuthUser(user);
    const googleName = (typeof payload.name === 'string' && payload.name.trim()) || authUser.name || null;
    const isNewGoogleUser = Boolean(isNew);

    return res.status(200).json({
      success: true,
      token,
      isNew,
      redirectTo: !authUser.name || isNewGoogleUser ? '/onboarding/name' : '/dashboard',
      user: {
        ...authUser,
        isNewGoogleUser,
        googleName,
      },
      message: isNew
        ? 'Account successfully created with Google!'
        : 'Successfully signed in with Google!',
    });
  } catch (err) {
    logger.error('Google authentication failed', { error: err.message });
    return res.status(500).json({
      success: false,
      error: 'Google authentication failed. Please try again.',
    });
  }
}

/**
 * GET /api/auth/google
 * Redirects to Google OAuth consent screen (or dev notice if credentials are dummy)
 */
function initiateGoogleOAuth(req, res, next) {
  const googleClientId = process.env.GOOGLE_CLIENT_ID;
  const clientBaseUrl = FRONTEND_URL;

  if (!googleClientId || googleClientId === 'dummy_google_client_id') {
    return res.redirect(`${clientBaseUrl}/login?auth_error=${encodeURIComponent('Google OAuth is not configured on this server.')}`);
  }

  return passport.authenticate('google', {
    scope: ['profile', 'email'],
    prompt: 'select_account',
    session: false,
  })(req, res, next);
}

/**
 * GET /api/auth/google/callback
 * Handles Google OAuth redirect callback.
 *
 * SECURITY: the JWT is returned in the URL *fragment* (`#...`), which browsers
 * never send to any server — unlike query strings, fragments do not leak into
 * server access logs, proxies, or the Referer header.
 */
function handleGoogleCallback(req, res, next) {
  const clientBaseUrl = FRONTEND_URL;

  passport.authenticate('google', { session: false }, (err, result, info) => {
    if (err || !result) {
      const msg = encodeURIComponent(err?.message || info?.message || 'Google authentication was cancelled.');
      return res.redirect(`${clientBaseUrl}/login#auth_error=${msg}`);
    }

    const { user, isNew, googleName } = result;
    const token = signAuthToken(user, '7d');
    const resolvedGoogleName = googleName || user.displayName?.trim() || '';
    const params = new URLSearchParams({
      auth_token: token,
      is_new: String(Boolean(isNew)),
    });
    if (isNew && resolvedGoogleName) {
      params.set('google_name', resolvedGoogleName);
    }

    // Redirect to /login — the page that consumes auth_token (AuthPage's
    // OAuth-return effect) — not to "/", which just forwards to /login
    // and would strip the URL fragment along the way.
    return res.redirect(`${clientBaseUrl}/login#${params.toString()}`);
  })(req, res, next);
}

module.exports = {
  login,
  sendOtp,
  verifyOtp,
  checkEmail,
  getMe,
  forgotPassword,
  verifyResetToken,
  resetPassword,
  handleGoogleAuth,
  initiateGoogleOAuth,
  handleGoogleCallback,
};

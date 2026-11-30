const prisma = require('../../db');
const bcrypt = require('bcryptjs');
const { validateDisplayName } = require('../utils/displayName');
const { getDailyXpActivity } = require('../services/activityService');

const PASSWORD_MIN_LENGTH = 8;
const TERMINAL_FONT_SIZES = new Set([12, 14, 16, 18, 20]);

/**
 * PATCH /api/user/name
 * Saves the authenticated user's display name after validation.
 */
async function updateUserName(req, res) {
  try {
    const validation = validateDisplayName(req.body?.name);
    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        error: validation.error,
      });
    }

    const data = { displayName: validation.value };
    if (req.body?.profileIsPublic !== undefined) {
      if (typeof req.body.profileIsPublic !== 'boolean') {
        return res.status(400).json({ success: false, error: 'Profile visibility must be public or private.' });
      }
      data.profileIsPublic = req.body.profileIsPublic;
    }

    const updatedUser = await prisma.user.update({
      where: { id: req.user.id },
      data,
      select: {
        id: true,
        username: true,
        email: true,
        displayName: true,
        xp: true,
        level: true,
        streak: true,
        createdAt: true,
        profileIsPublic: true,
      },
    });

    const savedName = updatedUser.displayName?.trim() || null;

    return res.status(200).json({
      success: true,
      redirectTo: '/dashboard',
      user: {
        ...updatedUser,
        displayName: savedName,
        name: savedName,
      },
    });
  } catch (err) {
    if (err?.code === 'P2025') {
      return res.status(404).json({
        success: false,
        error: 'User not found.',
      });
    }
    console.error('[updateUserName Error]:', err);
    return res.status(500).json({
      success: false,
      error: 'Failed to save your name. Please try again.',
    });
  }
}

async function getUserSettings(req, res) {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        displayName: true,
        email: true,
        theme: true,
        terminalFontSize: true,
        password: true,
        profileIsPublic: true,
      },
    });
    if (!user) return res.status(404).json({ success: false, error: 'User not found.' });
    return res.json({
      success: true,
      settings: {
        displayName: user.displayName?.trim() || '',
        email: user.email,
        theme: user.theme,
        terminalFontSize: user.terminalFontSize,
        hasPassword: Boolean(user.password),
        profileIsPublic: Boolean(user.profileIsPublic),
      },
    });
  } catch (err) {
    console.error('[getUserSettings Error]:', err);
    return res.status(500).json({ success: false, error: 'Failed to load settings.' });
  }
}

async function updateUserPreferences(req, res) {
  const { theme, terminalFontSize } = req.body ?? {};
  const data = {};
  if (theme !== undefined) {
    if (theme !== 'light' && theme !== 'dark') {
      return res.status(400).json({ success: false, error: 'Choose light or dark appearance.' });
    }
    data.theme = theme;
  }
  if (terminalFontSize !== undefined) {
    const size = Number(terminalFontSize);
    if (!Number.isInteger(size) || !TERMINAL_FONT_SIZES.has(size)) {
      return res.status(400).json({
        success: false,
        error: 'Choose a terminal font size from 12, 14, 16, 18, or 20px.',
      });
    }
    data.terminalFontSize = size;
  }
  if (Object.keys(data).length === 0) {
    return res.status(400).json({ success: false, error: 'No settings were provided.' });
  }

  try {
    const user = await prisma.user.update({
      where: { id: req.user.id },
      data,
      select: { theme: true, terminalFontSize: true },
    });
    return res.json({ success: true, settings: user });
  } catch (err) {
    console.error('[updateUserPreferences Error]:', err);
    return res.status(500).json({ success: false, error: 'Failed to save preferences.' });
  }
}

async function changePassword(req, res) {
  const { currentPassword, newPassword, confirmPassword } = req.body ?? {};
  if (typeof newPassword !== 'string' || newPassword.length < PASSWORD_MIN_LENGTH || /\s/.test(newPassword)) {
    return res.status(400).json({ success: false, error: 'Use at least 8 characters with no spaces.' });
  }
  if (newPassword !== confirmPassword) {
    return res.status(400).json({ success: false, error: 'New password and confirmation do not match.' });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { id: true, password: true },
    });
    if (!user) return res.status(404).json({ success: false, error: 'User not found.' });
    if (user.password) {
      if (typeof currentPassword !== 'string' || !currentPassword) {
        return res.status(400).json({ success: false, error: 'Enter your current password.' });
      }
      if (!(await bcrypt.compare(currentPassword, user.password))) {
        return res.status(400).json({ success: false, error: 'Current password is incorrect.' });
      }
      // A new password identical to the current one is rejected before hashing.
      if (await bcrypt.compare(newPassword, user.password)) {
        return res.status(400).json({ success: false, error: 'New password must be different from your current password.' });
      }
    }

    const hash = await bcrypt.hash(newPassword, 10);
    await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { password: hash } }),
      prisma.passwordResetToken.deleteMany({ where: { userId: user.id } }),
    ]);
    return res.json({ success: true, message: 'Password updated. Sign in again to continue.' });
  } catch (err) {
    console.error('[changePassword Error]:', err);
    return res.status(500).json({ success: false, error: 'Failed to change password.' });
  }
}

async function deleteAccount(req, res) {
  const { currentPassword, confirmation } = req.body ?? {};
  if (confirmation !== 'DELETE') {
    return res.status(400).json({ success: false, error: 'Type DELETE to confirm account removal.' });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { id: true, email: true, password: true },
    });
    if (!user) return res.status(404).json({ success: false, error: 'User not found.' });
    if (user.password && (typeof currentPassword !== 'string' || !(await bcrypt.compare(currentPassword, user.password)))) {
      return res.status(400).json({ success: false, error: 'Current password is incorrect.' });
    }

    await prisma.$transaction(async (tx) => {
      await tx.passwordResetToken.deleteMany({ where: { userId: user.id } });
      await tx.otp.deleteMany({ where: { email: user.email } });
      await tx.loginLog.deleteMany({ where: { email: user.email } });
      await tx.user.delete({ where: { id: user.id } });
    });
    return res.json({ success: true });
  } catch (err) {
    if (err?.code === 'P2025') return res.status(404).json({ success: false, error: 'User not found.' });
    console.error('[deleteAccount Error]:', err);
    return res.status(500).json({ success: false, error: 'Failed to delete the account.' });
  }
}

/**
 * GET /api/user/activity
 * Protected: requires a valid JWT. Returns the authenticated user's daily XP
 * totals for the trailing 365 days (profile heatmap + activity feed).
 */
async function getMyActivity(req, res) {
  try {
    const activity = await getDailyXpActivity(req.user.id);
    return res.json({ success: true, username: req.user.username, activity });
  } catch (err) {
    console.error('[getMyActivity Error]:', err);
    return res.status(500).json({ success: false, error: 'Failed to load activity.' });
  }
}

module.exports = { updateUserName, getUserSettings, updateUserPreferences, changePassword, deleteAccount, getMyActivity };


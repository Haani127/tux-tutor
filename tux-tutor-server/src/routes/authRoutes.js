const express = require('express');
const router = express.Router();
const {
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
} = require('../controllers/authController');
const { requireAuth } = require('../middleware/authMiddleware');
const {
  otpSendLimiter,
  emailCheckLimiter,
  loginLimiter,
  otpVerifyLimiter,
  passwordResetLimiter,
  resetPasswordLimiter,
} = require('../middleware/rateLimiter');

// Duplicate email check
router.post('/check-email', emailCheckLimiter, checkEmail);

// Registration & OTP endpoints
router.post('/register', otpSendLimiter, sendOtp);
router.post('/send-otp', otpSendLimiter, sendOtp);
router.post('/verify-otp', otpVerifyLimiter, verifyOtp);

// Password authentication (rate limited against brute force)
router.post('/login', loginLimiter, login);

// Google OAuth endpoints
router.get('/google', initiateGoogleOAuth);
router.get('/google/callback', handleGoogleCallback);
router.post('/google', handleGoogleAuth);

// Password Reset Flow (rate limited to prevent token guessing / mail abuse)
router.post('/forgot-password', passwordResetLimiter, forgotPassword);
router.get('/verify-reset-token', passwordResetLimiter, verifyResetToken);
router.post('/reset-password', resetPasswordLimiter, resetPassword);

// Protected session check
router.get('/me', requireAuth, getMe);

module.exports = router;

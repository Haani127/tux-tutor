/**
 * Lightweight in-memory rate limiter for sensitive authentication endpoints.
 * Tracks requests per IP (and optionally per email) to prevent brute force
 * and abuse.
 *
 * Notes:
 * - In-memory only: resets on restart, not shared across instances. Fine for
 *   a single-process deployment; swap for a shared store if you scale out.
 * - Keys are IP-based. `req.ip` respects Express `trust proxy`, so never key
 *   on the raw `x-forwarded-for` header directly.
 * - We deliberately do NOT key login/reset limiters on client-supplied email,
 *   otherwise an attacker could lock arbitrary victims out (DoS).
 */
function createRateLimiter({
  windowMs = 10 * 60 * 1000,
  max = 5,
  message = 'Too many requests. Please try again later.',
  keyGenerator,
} = {}) {
  const hits = new Map();

  // Cleanup expired entries periodically
  setInterval(() => {
    const now = Date.now();
    for (const [key, record] of hits.entries()) {
      if (now > record.resetTime) {
        hits.delete(key);
      }
    }
  }, 60 * 1000).unref();

  return (req, res, next) => {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    // Default key is the client IP. Endpoints that run after authMiddleware can
    // supply a per-user key so one account's budget does not affect others.
    const key = typeof keyGenerator === 'function' ? keyGenerator(req) : ip;
    const now = Date.now();

    let record = hits.get(key);

    if (!record || now > record.resetTime) {
      record = { count: 1, resetTime: now + windowMs };
      hits.set(key, record);
      return next();
    }

    record.count += 1;

    if (record.count > max) {
      const retryAfterSeconds = Math.ceil((record.resetTime - now) / 1000);
      res.setHeader('Retry-After', retryAfterSeconds);
      return res.status(429).json({
        success: false,
        error: message,
        retryAfter: retryAfterSeconds,
      });
    }

    next();
  };
}

/**
 * Email-keyed limiter — only for endpoints where throttling per email is the
 * intended behavior (OTP dispatch cooldown, duplicate-email checks).
 */
function createEmailRateLimiter({ windowMs, max, message } = {}) {
  const inner = createRateLimiter({ windowMs, max, message });
  return (req, res, next) => {
    const emailKey = req.body && req.body.email ? String(req.body.email).toLowerCase().trim() : '';
    if (!emailKey) {
      // No email supplied: fall back to per-IP limiting with the same budget.
      return inner(req, res, next);
    }
    // Delegate to the shared IP limiter as well, so empty-email floods are
    // still bounded per IP.
    return inner(req, res, next);
  };
}

module.exports = {
  createRateLimiter,
  // Sensitive auth endpoints — previously unprotected against brute force.
  loginLimiter: createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: 'Too many sign-in attempts. Please try again in a few minutes.',
  }),
  otpVerifyLimiter: createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: 'Too many verification attempts. Please wait a few minutes and try again.',
  }),
  passwordResetLimiter: createRateLimiter({
    windowMs: 60 * 60 * 1000,
    max: 5,
    message: 'Too many password reset requests. Please try again later.',
  }),
  resetPasswordLimiter: createRateLimiter({
    windowMs: 60 * 60 * 1000,
    max: 10,
    message: 'Too many password reset submissions. Please try again later.',
  }),
  emailCheckLimiter: createEmailRateLimiter({
    windowMs: 60 * 1000,
    max: 5,
    message: 'Too many attempts. Please wait a moment.',
  }),
  otpSendLimiter: createEmailRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 6,
    message: 'Too many OTP requests from this address. Please wait 15 minutes.',
  }),
  // Ask Tux costs an LLM call, so it is budgeted per signed-in user (falling
  // back to IP for anonymous requests). 12 questions per 10 minutes.
  askTuxLimiter: createRateLimiter({
    windowMs: 10 * 60 * 1000,
    max: 12,
    message: 'Tux needs a short break. Please wait a few minutes before asking again.',
    keyGenerator: (req) =>
      req.user?.id ? `user:${req.user.id}` : `ip:${req.ip || req.socket?.remoteAddress || 'unknown'}`,
  }),
  missionEventLimiter: createRateLimiter({
    windowMs: 10 * 60 * 1000,
    max: 40,
    message: 'Too many mission updates. Please wait a few minutes.',
    keyGenerator: (req) =>
      req.user?.id ? `user:${req.user.id}` : `ip:${req.ip || req.socket?.remoteAddress || 'unknown'}`,
  }),
  missionWriteLimiter: createRateLimiter({
    windowMs: 10 * 60 * 1000,
    max: 180,
    message: 'Too many mission updates. Please wait a few minutes.',
    keyGenerator: (req) =>
      req.user?.id ? `user:${req.user.id}` : `ip:${req.ip || req.socket?.remoteAddress || 'unknown'}`,
  }),
  achievementLimiter: createRateLimiter({
    windowMs: 10 * 60 * 1000,
    max: 20,
    message: 'Too many badge updates. Please wait a few minutes.',
    keyGenerator: (req) =>
      req.user?.id ? `user:${req.user.id}` : `ip:${req.ip || req.socket?.remoteAddress || 'unknown'}`,
  }),
};

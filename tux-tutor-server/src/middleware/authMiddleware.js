const jwt = require('jsonwebtoken');
const prisma = require('../../db');
const { JWT_SECRET } = require('../config/env');

/**
 * The JWT carries a "pv" tag (last 10 chars of the current bcrypt password
 * hash, or 'oauth' for password-less accounts). If the password changes or is
 * reset, the tag no longer matches and every previously issued token for that
 * user is rejected — stolen sessions cannot survive a password change.
 */
function extractBearerToken(req) {
  const authHeader = req.headers.authorization ?? '';
  return authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
}

/**
 * Middleware to verify JWT authentication token in incoming requests.
 * Verifies signature, expiry, and the password tag against the DB.
 */
async function requireAuth(req, res, next) {
  const token = extractBearerToken(req);

  if (!token) {
    return res.status(401).json({
      success: false,
      code: 'MISSING_TOKEN',
      error: 'Access denied. No authentication token provided.',
    });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });

    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: { password: true },
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        code: 'ACCOUNT_NOT_FOUND',
        error: 'Account not found. Please sign in again.',
      });
    }

    const expectedTag = user.password ? user.password.slice(-10) : 'oauth';
    if (!decoded.pv || decoded.pv !== expectedTag) {
      return res.status(401).json({
        success: false,
        code: 'SESSION_INVALIDATED',
        error: 'Your session was invalidated (password changed or expired). Please sign in again.',
      });
    }

    req.user = decoded;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        code: 'TOKEN_EXPIRED',
        error: 'Authentication session expired. Please sign in again.',
      });
    }

    return res.status(401).json({
      success: false,
      code: 'INVALID_TOKEN',
      error: 'Invalid authentication token.',
    });
  }
}

module.exports = {
  requireAuth,
};

const crypto = require('crypto');

const SUSPICIOUS_COMPLETION_THRESHOLD = 3;

function shouldFlagSuspiciousCompletions(count) {
  return Number(count) >= SUSPICIOUS_COMPLETION_THRESHOLD;
}

function noncesMatch(expected, provided) {
  if (typeof expected !== 'string' || typeof provided !== 'string') return false;
  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(provided, 'utf8');
  return expectedBuf.length === providedBuf.length && crypto.timingSafeEqual(expectedBuf, providedBuf);
}

function getCompletionRejection({ startedAt, storedNonce, presentedNonce, elapsedSeconds, minSeconds }) {
  if (!startedAt) {
    return {
      reason: 'missing_session',
      message: 'Mission session was not started on the server. Reload the mission and try again.',
    };
  }
  if (!noncesMatch(storedNonce, presentedNonce)) {
    return {
      reason: 'invalid_nonce',
      message: 'Mission validation proof is missing or invalid. Re-run "Check my work" and try again.',
    };
  }
  if (elapsedSeconds < minSeconds) {
    return {
      reason: 'too_fast',
      message: `Mission completed too quickly (minimum plausible time is ${minSeconds}s)`,
    };
  }
  return null;
}

module.exports = {
  SUSPICIOUS_COMPLETION_THRESHOLD,
  shouldFlagSuspiciousCompletions,
  noncesMatch,
  getCompletionRejection,
};

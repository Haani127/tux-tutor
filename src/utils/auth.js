/**
 * Authentication storage and token management utilities.
 * Handles unified access and sync between 'token' and 'tux_token' storage keys.
 */

const TOKEN_KEY = 'token';
const LEGACY_TOKEN_KEY = 'tux_token';
const USER_KEY = 'tux_user';

/**
 * Retrieves the stored auth token, checking both 'token' and 'tux_token'.
 * Automatically keeps both keys in sync in localStorage.
 *
 * @returns {string} The JWT string or empty string if not found.
 */
export function getStoredToken() {
  try {
    const token = localStorage.getItem(TOKEN_KEY) || localStorage.getItem(LEGACY_TOKEN_KEY) || '';
    if (token) {
      if (!localStorage.getItem(TOKEN_KEY)) {
        localStorage.setItem(TOKEN_KEY, token);
      }
      if (!localStorage.getItem(LEGACY_TOKEN_KEY)) {
        localStorage.setItem(LEGACY_TOKEN_KEY, token);
      }
    }
    return token;
  } catch {
    return '';
  }
}

/**
 * Persists the auth token under both storage keys.
 * If null/empty is passed, removes both keys.
 *
 * @param {string|null} token
 */
export function setStoredToken(token) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
      localStorage.setItem(LEGACY_TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(LEGACY_TOKEN_KEY);
    }
  } catch {
    // storage unavailable
  }
}

/**
 * Clears all user session and token data from localStorage.
 */
export function clearStoredAuth() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(LEGACY_TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  } catch {
    // storage unavailable
  }
}

/**
 * Reads the JWT payload locally. This is NOT signature verification — the
 * server remains the authority — but it lets the client recognise a token
 * that is already past its expiry without making a pointless network call.
 * Malformed tokens return null so they are never treated as "expired" on the
 * basis of a decoding failure alone.
 */
export function decodeTokenPayload(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const json = typeof atob === 'function'
      ? decodeURIComponent(escape(atob(padded)))
      : Buffer.from(padded, 'base64').toString('utf8');
    const payload = JSON.parse(json);
    return payload && typeof payload === 'object' ? payload : null;
  } catch {
    return null;
  }
}

/**
 * True only when we can confidently read a numeric `exp` that is in the past.
 * A small grace window protects against minor clock skew between client and
 * server (a timeout must never clear a still-valid session).
 */
export function isTokenExpired(token, nowMs = Date.now(), graceMs = 60_000) {
  const payload = decodeTokenPayload(token);
  if (!payload || typeof payload.exp !== 'number' || !Number.isFinite(payload.exp)) {
    return false;
  }
  return payload.exp * 1000 + graceMs < nowMs;
}

/**
 * Whether the locally stored session is structurally usable. Used only for
 * boot-time housekeeping; the server still validates the signature and the
 * password-version tag on every authenticated request.
 */
export function hasValidStoredSession() {
  const token = getStoredToken();
  return Boolean(token) && !isTokenExpired(token);
}


import { API_BASE } from './api';
import { clearStoredAuth, getStoredToken } from './auth';

/**
 * Single entry point for authenticated API calls.
 *
 * Any 401 from an authenticated request means the session is no longer
 * valid (expired token, password changed, deleted account, rotated secret).
 * Instead of leaving the app in a half-signed-in state, the client clears
 * the stored session and hands control to the app-level handler registered
 * with setUnauthorizedHandler(), which redirects to /login.
 */

let unauthorizedHandler = null;
let lastUnauthorizedAt = 0;
const UNAUTHORIZED_DEDUPE_MS = 1000;

export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

/**
 * Registers the app-wide 401 handler. Returns an unregister function.
 *
 * @param {(message: string) => void} handler
 */
export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
  return () => {
    if (unauthorizedHandler === handler) unauthorizedHandler = null;
  };
}

function handleUnauthorized(message) {
  clearStoredAuth();

  const now = Date.now();
  // Several requests can 401 at once on boot; only react once.
  if (now - lastUnauthorizedAt < UNAUTHORIZED_DEDUPE_MS) return;
  lastUnauthorizedAt = now;

  unauthorizedHandler?.(message);
}

/**
 * fetch() wrapper for the Tux Tutor API.
 *
 * @param {string} path — e.g. '/api/dashboard'
 * @param {RequestInit & { auth?: boolean, handleUnauthorized?: boolean }} [options]
 *   auth: false for public endpoints (login, register, reset) so a 401 is a
 *   normal credential error and never tears down the current session.
 *   handleUnauthorized: false for auxiliary requests (background preference
 *   fetches) that must not, on their own, end an otherwise valid session.
 * @returns {Promise<any>} parsed JSON body
 * @throws {ApiError}
 */
export async function apiFetch(path, options = {}) {
  const {
    auth = true,
    handleUnauthorized: sessionCritical = true,
    headers,
    ...rest
  } = options;
  const token = auth ? getStoredToken() : '';

  const response = await fetch(`${API_BASE}${path}`, {
    cache: 'no-store',
    ...rest,
    headers: {
      ...(rest.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (response.status === 401 && auth && sessionCritical) {
    const message = data?.error || 'Your session expired. Please sign in again.';
    handleUnauthorized(message);
    throw new ApiError(message, 401);
  }

  if (!response.ok || data?.success === false) {
    throw new ApiError(
      data?.error || `Request failed (${response.status})`,
      response.status
    );
  }

  return data;
}

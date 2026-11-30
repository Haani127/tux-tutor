/**
 * Single source of truth for the backend API base URL.
 *
 * - Dev: empty string → requests go to the Vite dev server (same origin) and
 *   are proxied to the Express backend via vite.config.js.
 * - Prod: empty string → same-origin (deploy frontend and API together), or
 *   set VITE_API_URL to the API origin when hosted separately.
 *
 * Never hardcode "http://localhost:5000" — it silently breaks production.
 */
const env = typeof import.meta.env === 'undefined' ? {} : import.meta.env;
export const API_BASE = env.VITE_API_URL ?? '';

/** Convenience: full URL for an API path, e.g. apiUrl('/api/auth/login'). */
export function apiUrl(path) {
  return `${API_BASE}${path}`;
}

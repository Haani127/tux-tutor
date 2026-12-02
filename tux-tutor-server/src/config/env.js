const path = require('path');
const crypto = require('crypto');

// Single place where environment variables are loaded and validated.
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const NODE_ENV = process.env.NODE_ENV || 'development';
const IS_PROD = NODE_ENV === 'production';
const IS_TEST = NODE_ENV === 'test';

/**
 * JWT secret policy:
 * - Production: required, >= 32 chars, fail-fast at boot. Never fall back.
 * - Dev/test: if missing, use an ephemeral random secret so tokens do NOT
 *   survive restarts with a publicly-known key.
 */
let JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET.length < 32) {
  if (IS_PROD) {
    throw new Error(
      '[env] JWT_SECRET must be set to at least 32 random characters in production. Generate one with: node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"'
    );
  }
  console.warn(
    '[env] JWT_SECRET is missing or too weak. Using an ephemeral dev secret — all tokens invalidate on restart.'
  );
  JWT_SECRET = crypto.randomBytes(48).toString('hex');
}

const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';

/**
 * Ask Tux LLM configuration (OpenAI-compatible Chat Completions API).
 * Supports OpenAI, Google Gemini (via GEMINI_API_KEY), or Grok/custom providers.
 * Optional: when the key is absent the endpoint reports 503 instead of
 * crashing the server, so the rest of the app keeps working.
 */
const usingGemini =
  !process.env.OPENAI_API_KEY && !process.env.LLM_API_KEY && Boolean(process.env.GEMINI_API_KEY);

const LLM_API_KEY =
  process.env.OPENAI_API_KEY ||
  process.env.LLM_API_KEY ||
  process.env.GEMINI_API_KEY ||
  '';
const LLM_BASE_URL = (
  process.env.OPENAI_BASE_URL ||
  process.env.LLM_BASE_URL ||
  (usingGemini
    ? 'https://generativelanguage.googleapis.com/v1beta/openai'
    : 'https://api.openai.com/v1')
).replace(/\/+$/, '');
const LLM_MODEL =
  process.env.OPENAI_MODEL ||
  process.env.LLM_MODEL ||
  (usingGemini ? process.env.GEMINI_MODEL || 'gemini-3-flash-preview' : 'gpt-4o-mini');

module.exports = {
  NODE_ENV,
  IS_PROD,
  IS_TEST,
  JWT_SECRET,
  FRONTEND_URL,
  LLM_API_KEY,
  LLM_BASE_URL,
  LLM_MODEL,
};

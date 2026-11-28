const https = require('https');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');

/**
 * googleTokenService — cryptographically verifies Google-issued ID tokens
 * (One Tap / Sign in with Google credentials) against Google's published
 * public keys (JWKS).
 *
 * NEVER trust a client-supplied email or googleId directly: an attacker can
 * simply POST someone else's email and take over the account. Identity must
 * come from a signature-verified token.
 */

const CERTS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const CERTS_MAX_TTL_MS = 60 * 60 * 1000; // refresh at least hourly
const CERTS_FETCH_TIMEOUT_MS = 5000;

let certCache = { keys: null, fetchedAt: 0, ttlMs: CERTS_MAX_TTL_MS };

function fetchGoogleCerts() {
  return new Promise((resolve, reject) => {
    const request = https.get(CERTS_URL, { timeout: CERTS_FETCH_TIMEOUT_MS }, (res) => {
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`Google certificate endpoint returned ${res.statusCode}`));
      }
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => {
        body += chunk;
      });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(body);
          const maxAgeSeconds = parseInt(
            (res.headers['cache-control'] || '').match(/max-age=(\d+)/)?.[1] || '3600',
            10
          );
          certCache = {
            keys: Array.isArray(parsed.keys) ? parsed.keys : [],
            fetchedAt: Date.now(),
            ttlMs: Math.min(maxAgeSeconds * 1000 || CERTS_MAX_TTL_MS, CERTS_MAX_TTL_MS),
          };
          resolve(certCache.keys);
        } catch (parseErr) {
          reject(new Error(`Failed to parse Google certificates: ${parseErr.message}`));
        }
      });
    });
    request.on('timeout', () => request.destroy(new Error('Google certificate request timed out')));
    request.on('error', reject);
  });
}

async function getGoogleKeys(forceRefetch = false) {
  const isStale =
    !certCache.keys || certCache.keys.length === 0 || Date.now() - certCache.fetchedAt > certCache.ttlMs;
  if (forceRefetch || isStale) {
    return fetchGoogleCerts();
  }
  return certCache.keys;
}

/**
 * Verifies a Google ID token and returns its payload.
 * Throws with a descriptive message when the token is invalid.
 *
 * @param {string} credential - The Google ID token (JWT) from One Tap / GIS.
 * @param {string} clientId - The OAuth client ID the token must be issued for.
 * @returns {Promise<{ sub: string, email: string, email_verified: boolean, name?: string, given_name?: string, picture?: string }>}
 */
async function verifyGoogleIdToken(credential, clientId) {
  if (!credential || typeof credential !== 'string') {
    throw new Error('A Google credential (ID token) is required.');
  }
  if (!clientId) {
    throw new Error('Google OAuth is not configured on this server (missing client ID).');
  }

  let header;
  try {
    const decoded = jwt.decode(credential, { complete: true });
    header = decoded?.header;
  } catch {
    header = null;
  }

  if (!header || header.alg !== 'RS256' || !header.kid) {
    throw new Error('Malformed Google credential.');
  }

  let keys = await getGoogleKeys(false);
  let jwk = keys.find((k) => k.kid === header.kid);

  if (!jwk) {
    // Key may have rotated since the cache was filled — refetch once.
    keys = await getGoogleKeys(true);
    jwk = keys.find((k) => k.kid === header.kid);
  }

  if (!jwk) {
    throw new Error('Google credential was signed by an unknown key.');
  }

  const publicKey = crypto.createPublicKey({ key: jwk, format: 'jwk' });

  let payload;
  try {
    payload = jwt.verify(credential, publicKey, {
      algorithms: ['RS256'],
      audience: clientId,
      issuer: ['https://accounts.google.com', 'accounts.google.com'],
    });
  } catch (verifyErr) {
    throw new Error(`Google credential verification failed: ${verifyErr.message}`);
  }

  if (!payload.sub) {
    throw new Error('Google credential is missing the subject (sub) claim.');
  }
  if (!payload.email || payload.email_verified !== true) {
    throw new Error('Google account email is missing or not verified.');
  }

  return payload;
}

module.exports = {
  verifyGoogleIdToken,
};

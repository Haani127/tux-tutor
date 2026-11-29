const prisma = require('../../db');

/**
 * Creates a user, retrying with an alternative username when a concurrent
 * signup claims the same name (Prisma P2002 unique-constraint race).
 *
 * @param {string} baseUsername - Desired username (sanitized internally).
 * @param {(username: string) => Promise<Object>} createWithUsername
 *        Callback that persists the user with the given username and returns
 *        the created record. Must throw on P2002 for us to retry.
 * @returns {Promise<Object>} The created user.
 */
async function createUserWithUniqueUsername(baseUsername, createWithUsername, { maxAttempts = 5 } = {}) {
  const cleanBase =
    String(baseUsername || 'operative')
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 20) || 'operative';

  let attempt = 0;
  for (;;) {
    const candidate = attempt === 0 ? cleanBase : `${cleanBase}_${attempt}`;
    try {
      // Still cheaply avoid the obvious collision before creating.
      const existing = await prisma.user.findUnique({
        where: { username: candidate },
        select: { id: true },
      });
      if (existing && attempt < maxAttempts) {
        attempt += 1;
        continue;
      }
      return await createWithUsername(candidate);
    } catch (err) {
      // Concurrent signup claimed the name between check and create — retry.
      if (err?.code === 'P2002' && attempt < maxAttempts) {
        attempt += 1;
        continue;
      }
      throw err;
    }
  }
}

module.exports = {
  createUserWithUniqueUsername,
};

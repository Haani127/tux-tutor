/**
 * Thin re-export so both import paths (`middleware/auth` and
 * `src/middleware/authMiddleware`) resolve to the single consolidated
 * implementation. Do not add new logic here.
 */
const { requireAuth } = require('../src/middleware/authMiddleware');

module.exports = { authMiddleware: requireAuth };

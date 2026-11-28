const express = require('express');
const { getLeaderboard } = require('./leaderboardController');
const { authMiddleware } = require('../../middleware/auth');

const router = express.Router();

/**
 * GET /api/leaderboard
 * All-time ranking of every learner, ordered by XP descending.
 * Protected by JWT auth middleware so the caller's own row can be flagged.
 */
router.get('/', authMiddleware, getLeaderboard);

module.exports = router;

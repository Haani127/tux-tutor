const { getLeaderboardData } = require('./leaderboardService');

/**
 * leaderboardController — handles GET /api/leaderboard.
 */

/**
 * GET /api/leaderboard
 * Protected: requires a valid JWT (set by authMiddleware).
 * Returns every user ranked by all-time XP plus the caller's own rank.
 */
async function getLeaderboard(req, res) {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ success: false, error: 'Unauthorized' });
    }

    const data = await getLeaderboardData(userId);
    return res.json({ success: true, ...data });
  } catch (err) {
    console.error('[leaderboardController] Error:', err.message);
    return res
      .status(500)
      .json({ success: false, error: 'Failed to load the leaderboard' });
  }
}

module.exports = { getLeaderboard };

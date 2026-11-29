const { getDashboardData, getDailyMission, saveEarnedAchievements } = require('./dashboardService');

/**
 * dashboardController — handles GET /api/dashboard and GET /api/dashboard/daily-mission
 */

/**
 * GET /api/dashboard
 * Protected: requires valid JWT (set by auth middleware).
 */
async function getDashboard(req, res) {
  try {
    // req.user.id is set by the auth middleware (JWT verification)
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const data = await getDashboardData(userId);
    return res.json(data);
  } catch (err) {
    console.error('[dashboardController] Error:', err.message);
    return res.status(500).json({ error: 'Failed to load dashboard data' });
  }
}

/**
 * GET /api/dashboard/daily-mission
 * Returns the deterministic Command of the Day for the authenticated user.
 */
async function getDailyMissionHandler(req, res) {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const dailyMission = await getDailyMission(userId);
    return res.json({ success: true, dailyMission });
  } catch (err) {
    console.error('[dashboardController:daily] Error:', err.message);
    return res.status(500).json({ error: 'Failed to load daily mission' });
  }
}

async function saveAchievements(req, res) {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const badges = Array.isArray(req.body?.badges) ? req.body.badges : [];
    const achievements = await saveEarnedAchievements(userId, badges);
    return res.json({ success: true, achievements });
  } catch (err) {
    console.error('[dashboardController:achievements] Error:', err.message);
    return res.status(500).json({ error: 'Failed to save earned badges' });
  }
}

module.exports = { getDashboard, getDailyMissionHandler, saveAchievements };

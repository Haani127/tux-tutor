const express = require('express');
const { getDashboard, getDailyMissionHandler, saveAchievements } = require('./dashboardController');
const { authMiddleware } = require('../../middleware/auth');
const { achievementLimiter } = require('../../src/middleware/rateLimiter');

const router = express.Router();

/**
 * GET /api/dashboard
 * Returns all data needed for the dashboard page.
 * Protected by JWT auth middleware.
 */
router.get('/', authMiddleware, getDashboard);
router.post('/achievements', authMiddleware, achievementLimiter, saveAchievements);

/**
 * GET /api/dashboard/daily-mission
 * Returns the Command of the Day.
 */
router.get('/daily-mission', authMiddleware, getDailyMissionHandler);

module.exports = router;

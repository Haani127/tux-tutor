const analyticsService = require('./analyticsService');

async function getAnalytics(req, res, next) {
  try {
    const result = await analyticsService.getAnalyticsData({ days: req.query.days });
    res.json({ success: true, analytics: result });
  } catch (err) {
    next(err);
  }
}

module.exports = { getAnalytics };

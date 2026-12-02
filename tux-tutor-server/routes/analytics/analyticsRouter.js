const express = require('express');
const prisma = require('../../db');
const { authMiddleware } = require('../../middleware/auth');
const { getAnalytics } = require('./analyticsController');

const router = express.Router();

async function requireAdmin(req, res, next) {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.id }, select: { role: true } });
    if (String(user?.role || '').toLowerCase() !== 'admin') return res.status(403).json({ success: false, error: 'Admin access required.' });
    next();
  } catch (err) {
    next(err);
  }
}

router.get('/', authMiddleware, requireAdmin, getAnalytics);

module.exports = router;

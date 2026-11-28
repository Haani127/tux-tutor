const express = require('express');
const {
  getMission,
  startMission,
  getHint,
  askTux,
  saveProgress,
  recordMissionFailure,
  recordMissionAbandoned,
  recordSudoCommand,
  completeMission,
} = require('./missionController');
const { authMiddleware } = require('../../middleware/auth');
const { askTuxLimiter, missionEventLimiter, missionWriteLimiter } = require('../../src/middleware/rateLimiter');

const router = express.Router();

// Mission content (including validation scripts) is only for signed-in users.
router.get('/:id', authMiddleware, getMission);

// Authenticated progression endpoints
router.post('/:id/start', authMiddleware, missionWriteLimiter, startMission);
router.post('/:id/hints/:index', authMiddleware, missionWriteLimiter, getHint);
// LLM-backed, so it is budgeted per user. Runs after auth so the limiter can
// key on req.user.id instead of the shared IP.
router.post('/:id/ask-tux', authMiddleware, askTuxLimiter, askTux);
router.post('/:id/progress', authMiddleware, missionWriteLimiter, saveProgress);
router.post('/:id/failure', authMiddleware, missionWriteLimiter, recordMissionFailure);
router.post('/:id/abandoned', authMiddleware, missionEventLimiter, missionWriteLimiter, recordMissionAbandoned);
router.post('/:id/commands', authMiddleware, missionWriteLimiter, recordSudoCommand);
router.post('/:id/complete', authMiddleware, missionWriteLimiter, completeMission);

module.exports = router;

const missionService = require('./missionService');

async function getMission(req, res, next) {
  try {
    const missionId = parseInt(req.params.id, 10);
    if (isNaN(missionId)) {
      return res.status(400).json({ error: 'Invalid mission ID' });
    }
    const userId = req.user?.id || null;
    const mission = await missionService.getMissionById(missionId, userId);
    res.json({ success: true, mission });
  } catch (err) {
    if (err.message === 'Mission not found') {
      return res.status(404).json({ error: 'Mission not found' });
    }
    next(err);
  }
}

async function startMission(req, res, next) {
  try {
    const missionId = parseInt(req.params.id, 10);
    if (isNaN(missionId)) {
      return res.status(400).json({ error: 'Invalid mission ID' });
    }
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Authentication required to track progress' });
    }
    const result = await missionService.startMission(missionId, userId);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function getHint(req, res) {
  try {
    const missionId = parseInt(req.params.id, 10);
    const hintIndex = parseInt(req.params.index, 10);
    if (isNaN(missionId) || isNaN(hintIndex)) {
      return res.status(400).json({ error: 'Invalid mission or hint index' });
    }
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    const result = await missionService.revealHint(missionId, hintIndex, userId);
    res.json({ success: true, ...result });
  } catch (err) {
    if (isBusinessError(err.message)) {
      return res.status(400).json({ error: err.message });
    }
    console.error('[missionController:getHint]', err);
    return res.status(500).json({ error: 'Failed to reveal hint' });
  }
}

async function askTux(req, res) {
  try {
    const missionId = parseInt(req.params.id, 10);
    if (isNaN(missionId)) {
      return res.status(400).json({ error: 'Invalid mission ID' });
    }
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const { question, commands } = req.body ?? {};
    const result = await missionService.askTux(missionId, userId, { question, commands });
    res.json({ success: true, ...result });
  } catch (err) {
    if (err.message === 'Mission not found') {
      return res.status(404).json({ error: err.message });
    }
    if (typeof err.statusCode === 'number') {
      return res.status(err.statusCode).json({ error: err.message });
    }
    console.error('[missionController:askTux]', err);
    return res.status(500).json({ error: 'Ask Tux failed. Please try again.' });
  }
}

async function saveProgress(req, res, next) {
  try {
    const missionId = parseInt(req.params.id, 10);
    if (isNaN(missionId)) {
      return res.status(400).json({ error: 'Invalid mission ID' });
    }
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    const { stepsCompleted, hintsUsed } = req.body ?? {};
    const result = await missionService.saveProgress(missionId, userId, { stepsCompleted, hintsUsed });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function recordMissionFailure(req, res, next) {
  try {
    const missionId = parseInt(req.params.id, 10);
    if (isNaN(missionId)) return res.status(400).json({ error: 'Invalid mission ID' });
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: 'Authentication required' });
    const result = await missionService.recordMissionFailure(missionId, userId);
    res.json({ success: true, ...result });
  } catch (err) {
    if (err.message === 'Mission not found') return res.status(404).json({ error: err.message });
    next(err);
  }
}

async function recordMissionAbandoned(req, res, next) {
  try {
    const missionId = parseInt(req.params.id, 10);
    if (isNaN(missionId)) return res.status(400).json({ error: 'Invalid mission ID' });
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: 'Authentication required' });
    const result = await missionService.recordMissionAbandoned(missionId, userId);
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

async function recordSudoCommand(req, res) {
  try {
    const missionId = parseInt(req.params.id, 10);
    if (isNaN(missionId)) return res.status(400).json({ error: 'Invalid mission ID' });
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ error: 'Authentication required' });
    const result = await missionService.recordSudoCommand(missionId, userId, req.body?.command);
    res.json({ success: true, ...result });
  } catch (err) {
    if (err.message === 'Mission not found') return res.status(404).json({ error: err.message });
    if (typeof err.statusCode === 'number') return res.status(err.statusCode).json({ error: err.message });
    console.error('[missionController:recordSudoCommand]', err);
    res.status(500).json({ error: 'Failed to record terminal command' });
  }
}

async function completeMission(req, res) {
  try {
    const missionId = parseInt(req.params.id, 10);
    if (isNaN(missionId)) {
      return res.status(400).json({ error: 'Invalid mission ID' });
    }
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    const { timeElapsedSeconds, nonce, timezoneOffsetMinutes } = req.body ?? {};
    const result = await missionService.completeMission(missionId, userId, {
      timeElapsedSeconds,
      nonce,
      timezoneOffsetMinutes,
    });
    res.json({ success: true, ...result });
  } catch (err) {
    if (err.message === 'Mission not found') {
      return res.status(404).json({ error: err.message });
    }
    if (err.message === 'User not found') {
      return res.status(404).json({ error: err.message });
    }
    if (isBusinessError(err.message)) {
      return res.status(400).json({ error: err.message });
    }
    console.error('[missionController:completeMission]', err);
    return res.status(500).json({ error: 'Failed to record mission completion' });
  }
}

// Errors that represent legitimate client-side outcomes (not server faults).
const KNOWN_BUSINESS_ERRORS = new Set([
  'Hint index out of range',
  'Mission session was not started on the server. Reload the mission and try again.',
  'Mission validation proof is missing or invalid. Re-run "Check my work" and try again.',
]);

function isBusinessError(message) {
  if (typeof message !== 'string') return false;
  if (KNOWN_BUSINESS_ERRORS.has(message)) return true;
  return message.startsWith('Mission completed too quickly');
}

module.exports = {
  getMission,
  startMission,
  getHint,
  askTux,
  saveProgress,
  recordMissionFailure,
  recordMissionAbandoned,
  recordSudoCommand,
  completeMission,
};

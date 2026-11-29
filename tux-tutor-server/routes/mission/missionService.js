const crypto = require('crypto');
const prisma = require('../../db');
const { getDailyMission, getTodayDateString } = require('../dashboard/dashboardService');
const { generateHint } = require('../../src/services/tutorService');
const { resolveStreakAfterCompletion } = require('../../src/services/streakService');
const {
  shouldFlagSuspiciousCompletions,
  getCompletionRejection,
} = require('../../src/services/missionSecurity');

const MAX_QUESTION_CHARS = 500;
const MAX_COMMAND_CHARS = 300;
const MAX_CONTEXT_COMMANDS = 10;

/**
 * XP penalty shared by curated hints and Ask Tux questions:
 * 0 → 100%, 1 → 80%, 2 → 60%, 3+ → 40% floor.
 */
function xpPenaltyMultiplier(assistCount) {
  if (assistCount === 1) return 0.8;
  if (assistCount === 2) return 0.6;
  if (assistCount >= 3) return 0.4;
  return 1;
}

// Per-session validation proof. `/start` issues a fresh nonce; the mission's
// `validateScript` echoes it into the VM (via the `{{nonce}}` placeholder) and
// the client returns it on `/complete`. The nonce is single-use.
const VALIDATION_NONCE_BYTES = 32;

function generateValidationNonce() {
  return crypto.randomBytes(VALIDATION_NONCE_BYTES).toString('hex');
}

async function logRejectedCompletion(userId, missionId, reason) {
  const now = new Date();
  const updatedUser = await prisma.$transaction(async (tx) => {
    await tx.missionSecurityEvent.create({
      data: { userId, missionId, reason },
    });
    await tx.missionEvent.create({
      data: { userId, missionId, event: 'failed_validation', metadata: { reason } },
    });

    const user = await tx.user.update({
      where: { id: userId },
      data: { suspiciousCompletionCount: { increment: 1 } },
      select: {
        suspiciousCompletionCount: true,
        suspiciousActivityFlaggedAt: true,
      },
    });

    if (
      !user.suspiciousActivityFlaggedAt &&
      shouldFlagSuspiciousCompletions(user.suspiciousCompletionCount)
    ) {
      return tx.user.update({
        where: { id: userId },
        data: { suspiciousActivityFlaggedAt: now },
        select: { suspiciousCompletionCount: true, suspiciousActivityFlaggedAt: true },
      });
    }

    return user;
  });

  console.warn('[missionSecurity] Rejected mission completion', {
    userId,
    missionId,
    reason,
    rejectedCompletionCount: updatedUser.suspiciousCompletionCount,
    flagged: Boolean(updatedUser.suspiciousActivityFlaggedAt),
  });
}

async function recordMissionEvent(userId, missionId, event, metadata = {}) {
  return prisma.missionEvent.create({
    data: { userId, missionId, event, metadata },
  });
}

const LEVEL_TIERS = [
  { min: 1,  max: 5,  title: 'Egg' },
  { min: 6,  max: 10, title: 'Chick' },
  { min: 11, max: 20, title: 'Rockhopper' },
  { min: 21, max: 35, title: 'Emperor' },
  { min: 36, max: Infinity, title: 'Root Penguin' },
];

function getLevelTitle(level) {
  const tier = LEVEL_TIERS.find((t) => level >= t.min && level <= t.max);
  return tier ? tier.title : 'Egg';
}

function calculateLevelFromXp(xp) {
  return Math.max(1, Math.floor(xp / 500) + 1);
}

/**
 * Get mission definition for the workspace.
 * Omits full hints array beyond what the user has unlocked.
 */
async function getMissionById(missionId, userId) {
  const mission = await prisma.mission.findUnique({
    where: { id: missionId },
    include: {
      worldRef: true,
    },
  });

  if (!mission) {
    throw new Error('Mission not found');
  }

  let userMission = null;
  if (userId) {
    userMission = await prisma.userMission.findUnique({
      where: {
        userId_missionId: {
          userId,
          missionId,
        },
      },
    });
  }

  const allHints = Array.isArray(mission.hints) ? mission.hints : [];
  const hintsUsedCount = userMission?.hintsUsed || 0;
  // Only reveal hints up to hintsUsedCount
  const revealedHints = allHints.slice(0, hintsUsedCount);

  return {
    id: mission.id,
    worldId: mission.worldId,
    worldName: mission.worldRef?.name || mission.world || 'Linux World',
    worldOrderIndex: mission.worldRef?.orderIndex || 1,
    orderIndex: mission.orderIndex,
    type: mission.type,
    title: mission.title,
    description: mission.description,
    xpReward: mission.xpReward,
    instructions: mission.instructions || mission.description,
    goal: mission.goal || mission.title,
    steps: Array.isArray(mission.steps) ? mission.steps : [],
    seedFiles: Array.isArray(mission.seedFiles) ? mission.seedFiles : [],
    setupScript: mission.setupScript || '',
    validateScript: mission.validateScript || '',
    fastForwardScript: mission.fastForwardScript || '',
    allowUpload: Boolean(mission.allowUpload),
    uploadConfig: mission.uploadConfig || null,
    minSeconds: mission.minSeconds || 3,
    requiresStateFrom: mission.requiresStateFrom || null,
    totalHints: allHints.length,
    hintsUsed: hintsUsedCount,
    askTuxUsed: userMission?.askTuxUsed || 0,
    revealedHints,
    userProgress: userMission
      ? {
          status: userMission.status,
          startedAt: userMission.startedAt,
          completedAt: userMission.completedAt,
          stepsCompleted: userMission.stepsCompleted || [],
          hintsUsed: userMission.hintsUsed,
          askTuxUsed: userMission.askTuxUsed || 0,
          xpAwarded: userMission.xpAwarded,
        }
      : null,
  };
}

/**
 * Start or initialize mission progress for a user.
 *
 * Issues a fresh validation nonce for this session. Any previous nonce is
 * replaced, so an old session's proof can never be replayed.
 */
async function startMission(missionId, userId) {
  const mission = await prisma.mission.findUnique({ where: { id: missionId } });
  if (!mission) throw new Error('Mission not found');

  const now = new Date();
  const validationNonce = generateValidationNonce();
  const userMission = await prisma.userMission.upsert({
    where: {
      userId_missionId: {
        userId,
        missionId,
      },
    },
    update: {
      startedAt: now,
      validationNonce,
    },
    create: {
      userId,
      missionId,
      status: 'in_progress',
      startedAt: now,
      stepsCompleted: [],
      hintsUsed: 0,
      xpAwarded: 0,
      validationNonce,
    },
  });

  await recordMissionEvent(userId, missionId, 'started');

  return {
    success: true,
    missionId,
    startedAt: userMission.startedAt,
    status: userMission.status,
    nonce: validationNonce,
  };
}

/**
 * Reveal progressive hint at index and record usage.
 */
async function revealHint(missionId, hintIndex, userId) {
  const mission = await prisma.mission.findUnique({ where: { id: missionId } });
  if (!mission) throw new Error('Mission not found');

  const allHints = Array.isArray(mission.hints) ? mission.hints : [];
  if (hintIndex < 0 || hintIndex >= allHints.length) {
    throw new Error('Hint index out of range');
  }

  const newHintsUsed = hintIndex + 1;

  const userMission = await prisma.userMission.upsert({
    where: {
      userId_missionId: {
        userId,
        missionId,
      },
    },
    update: {
      hintsUsed: {
        increment: 0, // ensure field exists
      },
    },
    create: {
      userId,
      missionId,
      status: 'in_progress',
      startedAt: new Date(),
      stepsCompleted: [],
      hintsUsed: newHintsUsed,
    },
  });

  const updatedHintsUsed = Math.max(userMission.hintsUsed || 0, newHintsUsed);
  if (updatedHintsUsed !== userMission.hintsUsed) {
    await prisma.userMission.update({
      where: { id: userMission.id },
      data: { hintsUsed: updatedHintsUsed },
    });
    await recordMissionEvent(userId, missionId, 'hint_used', { hintIndex });
  }

  return {
    hint: allHints[hintIndex],
    hintIndex,
    totalHints: allHints.length,
    hintsUsed: updatedHintsUsed,
  };
}

/**
 * Normalizes client-supplied terminal context before it reaches the model.
 * Keeps the last 10 non-empty commands, strips control characters, and caps
 * each command length so a tampered client cannot blow up the prompt.
 */
function sanitizeCommands(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((cmd) => typeof cmd === 'string')
    .map((cmd) => cmd.replace(/[\u0000-\u001f\u007f]/g, ' ').trim())
    .filter(Boolean)
    .map((cmd) => cmd.slice(0, MAX_COMMAND_CHARS))
    .slice(-MAX_CONTEXT_COMMANDS);
}

/**
 * Ask Tux for a short, non-solution hint.
 *
 * SECURITY / COST:
 * - The question and command context are untrusted input; the system prompt
 *   treats them as data and forbids full answers.
 * - Each answered question increments `askTuxUsed`, which feeds the same XP
 *   penalty as curated hints. The increment happens only after the model
 *   responds, so a failed request never charges the learner.
 * - `askTuxUsed` is deliberately separate from `hintsUsed` so questions never
 *   unlock the mission's curated hints.
 */
async function askTux(missionId, userId, { question, commands } = {}) {
  const mission = await prisma.mission.findUnique({ where: { id: missionId } });
  if (!mission) throw new Error('Mission not found');

  const cleanQuestion = typeof question === 'string' ? question.trim() : '';
  if (!cleanQuestion) {
    const err = new Error('Type a question for Tux first.');
    err.statusCode = 400;
    throw err;
  }
  if (cleanQuestion.length > MAX_QUESTION_CHARS) {
    const err = new Error(`Questions must be ${MAX_QUESTION_CHARS} characters or fewer.`);
    err.statusCode = 400;
    throw err;
  }

  const recentCommands = sanitizeCommands(commands);

  const answer = await generateHint({
    mission,
    question: cleanQuestion,
    commands: recentCommands,
  });

  const progress = await prisma.userMission.upsert({
    where: { userId_missionId: { userId, missionId } },
    update: { askTuxUsed: { increment: 1 } },
    create: {
      userId,
      missionId,
      status: 'in_progress',
      startedAt: new Date(),
      stepsCompleted: [],
      hintsUsed: 0,
      askTuxUsed: 1,
    },
    select: { hintsUsed: true, askTuxUsed: true },
  });

  const assistCount = (progress.hintsUsed || 0) + (progress.askTuxUsed || 0);

  return {
    answer,
    askTuxUsed: progress.askTuxUsed,
    hintsUsed: progress.hintsUsed,
    assistCount,
    xpMultiplier: xpPenaltyMultiplier(assistCount),
  };
}

/**
 * Save interim step checklist progress.
 *
 * SECURITY: `hintsUsed` can only move forward — a tampered client cannot
 * reset it to 0 after viewing hints to dodge the XP penalty.
 */
async function saveProgress(missionId, userId, { stepsCompleted, hintsUsed } = {}) {
  const cleanSteps = Array.isArray(stepsCompleted)
    ? stepsCompleted.filter((s) => typeof s === 'string' || typeof s === 'number').slice(0, 50)
    : [];
  const requestedHints = Math.max(0, Math.floor(Number(hintsUsed) || 0));

  const existing = await prisma.userMission.findUnique({
    where: { userId_missionId: { userId, missionId } },
    select: { hintsUsed: true, stepsCompleted: true },
  });
  const effectiveHints = Math.max(existing?.hintsUsed || 0, requestedHints);
  const oldSteps = Array.isArray(existing?.stepsCompleted) ? existing.stepsCompleted : [];
  const newlyCompletedSteps = cleanSteps.filter((step) => !oldSteps.includes(step));

  await prisma.userMission.upsert({
    where: {
      userId_missionId: {
        userId,
        missionId,
      },
    },
    update: {
      stepsCompleted: cleanSteps,
      hintsUsed: effectiveHints,
    },
    create: {
      userId,
      missionId,
      status: 'in_progress',
      startedAt: new Date(),
      stepsCompleted: cleanSteps,
      hintsUsed: effectiveHints,
    },
  });

  await Promise.all(newlyCompletedSteps.map((stepId) =>
    recordMissionEvent(userId, missionId, 'step_completed', { stepId: String(stepId) })
  ));

  return { success: true };
}

async function recordMissionFailure(missionId, userId) {
  const mission = await prisma.mission.findUnique({ where: { id: missionId }, select: { id: true } });
  if (!mission) throw new Error('Mission not found');

  return prisma.$transaction(async (tx) => {
    const existing = await tx.userMission.findUnique({
      where: { userId_missionId: { userId, missionId } },
      select: { status: true },
    });
    if (existing?.status === 'completed') {
      const user = await tx.user.findUnique({ where: { id: userId }, select: { failureCount: true } });
      return { failureCount: user?.failureCount || 0, ignored: true };
    }

    await tx.userMission.upsert({
      where: { userId_missionId: { userId, missionId } },
      update: {},
      create: {
        userId,
        missionId,
        status: 'in_progress',
        startedAt: new Date(),
        stepsCompleted: [],
        hintsUsed: 0,
      },
    });
    const user = await tx.user.update({
      where: { id: userId },
      data: { failureCount: { increment: 1 } },
      select: { failureCount: true },
    });
    await tx.missionEvent.create({
      data: { userId, missionId, event: 'failed_validation', metadata: { reason: 'validator_failed' } },
    });
    return { failureCount: user.failureCount, ignored: false };
  });
}

async function recordMissionAbandoned(missionId, userId) {
  const progress = await prisma.userMission.findUnique({
    where: { userId_missionId: { userId, missionId } },
    select: { status: true },
  });
  if (!progress || progress.status === 'completed') return { recorded: false };
  await recordMissionEvent(userId, missionId, 'abandoned');
  return { recorded: true };
}

async function recordSudoCommand(missionId, userId, command) {
  const mission = await prisma.mission.findUnique({ where: { id: missionId }, select: { id: true } });
  if (!mission) throw new Error('Mission not found');
  if (typeof command !== 'string' || !/^\s*sudo(?:\s|$)/i.test(command)) {
    const err = new Error('Command was not recognized as sudo.');
    err.statusCode = 400;
    throw err;
  }

  const user = await prisma.user.update({
    where: { id: userId },
    data: { sudoCount: { increment: 1 } },
    select: { sudoCount: true },
  });
  return { sudoCount: user.sudoCount };
}

/**
 * Complete mission idempotently, award XP (with progressive hint penalty), update streak and level.
 *
 * Integrity guarantees:
 * - The minimum-time anti-cheat uses the SERVER-recorded startedAt only; the
 *   client-supplied timeElapsedSeconds is informational and cannot bypass it.
 * - Completion must reference an existing server-tracked session (created by
 *   /start). Direct API calls that skip /start are rejected.
 * - Completion must echo the per-session `validationNonce` issued by /start,
 *   which the mission's validator writes inside the VM. Stale, missing, or
 *   forged nonces are rejected and the nonce is cleared after use.
 * - XP is awarded exactly once via an atomic conditional update (CAS) inside a
 *   transaction, so concurrent requests cannot double-award, and the user's XP
 *   is incremented atomically so concurrent completions never lose updates.
 */
async function completeMission(missionId, userId, { nonce, timezoneOffsetMinutes } = {}) {
  // `options.timeElapsedSeconds` (client-reported) is deliberately ignored for
  // any security decision — see the integrity notes above.
  const mission = await prisma.mission.findUnique({
    where: { id: missionId },
    include: { worldRef: true },
  });
  if (!mission) throw new Error('Mission not found');

  const now = new Date();
  const offsetMinutes = Number(timezoneOffsetMinutes);
  const localHour = Number.isFinite(offsetMinutes) && offsetMinutes >= -840 && offsetMinutes <= 720
    ? new Date(now.getTime() - offsetMinutes * 60_000).getUTCHours()
    : now.getHours();
  const completedAtNight = localHour >= 0 && localHour < 4;
  const todayStr = getTodayDateString(now);

  // Daily mission pick is deterministic — safe to compute outside the transaction.
  const dailyMission = await getDailyMission(userId, now);

  const result = await prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: userId } });
    if (!user) throw new Error('User not found');

    const existingProgress = await tx.userMission.findUnique({
      where: {
        userId_missionId: {
          userId,
          missionId,
        },
      },
    });

    // Idempotency: If already completed, do not award XP again!
    if (existingProgress?.status === 'completed') {
      return {
        alreadyCompleted: true,
        xpAwarded: 0,
        totalXp: user.xp,
        newLevel: user.level,
        levelTitle: getLevelTitle(user.level),
        streak: user.streakCurrent,
        streakFreezeUsed: false,
        nextMission: null,
        message: 'Mission was already completed previously.',
      };
    }

    const minTime = mission.minSeconds || 2;
    const elapsedSeconds = existingProgress?.startedAt
      ? (now.getTime() - new Date(existingProgress.startedAt).getTime()) / 1000
      : 0;
    const rejection = getCompletionRejection({
      startedAt: existingProgress?.startedAt,
      storedNonce: existingProgress?.validationNonce,
      presentedNonce: nonce,
      elapsedSeconds,
      minSeconds: minTime,
    });
    if (rejection) {
      return { rejected: rejection };
    }

    // Next mission discovery
    const nextMissionInWorld = await tx.mission.findFirst({
      where: {
        worldId: mission.worldId,
        orderIndex: { gt: mission.orderIndex },
      },
      orderBy: { orderIndex: 'asc' },
      select: { id: true, title: true, orderIndex: true, type: true },
    });

    let nextMission = nextMissionInWorld;
    if (!nextMission) {
      const nextWorld = await tx.world.findFirst({
        where: { orderIndex: { gt: mission.worldRef?.orderIndex || 1 } },
        orderBy: { orderIndex: 'asc' },
        include: {
          missions: {
            orderBy: { orderIndex: 'asc' },
            take: 1,
          },
        },
      });
      if (nextWorld?.missions?.length) {
        nextMission = nextWorld.missions[0];
      }
    }

    // Calculate XP penalty for hints used and Ask Tux questions
    const hintsUsed =
      (existingProgress.hintsUsed || 0) + (existingProgress.askTuxUsed || 0);
    const penaltyMultiplier = xpPenaltyMultiplier(hintsUsed);

    const xpAwarded = Math.max(10, Math.round(mission.xpReward * penaltyMultiplier));

    // Streak calculations — only increments when completing today's Command of the Day.
    // A missed day (gap > 1) spends a banked streak freeze when available, so the
    // streak carries instead of resetting. No freeze → reset to 1.
    const isDailyMission = Boolean(dailyMission && dailyMission.id === missionId);
    const notCompletedToday = user.lastDailyCompletedDate !== todayStr;

    const {
      newStreakCurrent,
      newStreakBest,
      streakIncremented,
      streakFreezeUsed,
      streakFreezesAfter,
    } = resolveStreakAfterCompletion({
      streakCurrent: user.streakCurrent,
      streakBest: user.streakBest,
      lastDailyCompletedDate: user.lastDailyCompletedDate,
      streakFreezes: user.streakFreezes,
      isDailyMission,
      notCompletedToday,
      now,
    });

    // Atomic claim: only the request that flips status wins the XP award.
    // `updateMany` with a status guard is a compare-and-swap — two concurrent
    // completions cannot both match.
    const claimed = await tx.userMission.updateMany({
      where: { userId, missionId, status: { not: 'completed' } },
      data: {
        status: 'completed',
        completedAt: now,
        score: 100,
        xpAwarded,
        // Single-use proof: a completed mission can no longer be replayed.
        validationNonce: null,
      },
    });

    const alreadyCompletedPath = claimed.count === 0;
    if (alreadyCompletedPath) {
      // A concurrent completion won the race — treat as idempotent re-complete.
      return {
        alreadyCompleted: true,
        xpAwarded: 0,
        totalXp: user.xp,
        newLevel: user.level,
        levelTitle: getLevelTitle(user.level),
        streak: user.streakCurrent,
        streakFreezeUsed: false,
        nextMission: nextMission ? { id: nextMission.id, title: nextMission.title } : null,
        message: 'Mission was already completed previously.',
      };
    }

    // Atomic XP increment — safe under concurrency (no lost updates).
    const updatedUser = await tx.user.update({
      where: { id: userId },
      data: {
        xp: { increment: xpAwarded },
        streak: newStreakCurrent,
        streakCurrent: newStreakCurrent,
        streakBest: newStreakBest,
        lastActiveDate: now,
        nightOwl: Boolean(user.nightOwl || completedAtNight),
        streakFreezes: streakFreezesAfter,
        ...(streakFreezeUsed ? { lastFreezeGrantedAt: now } : {}),
        ...(streakIncremented ? { lastDailyCompletedDate: todayStr } : {}),
      },
    });

    const newLevel = calculateLevelFromXp(updatedUser.xp);
    const finalUser =
      newLevel !== updatedUser.level
        ? await tx.user.update({ where: { id: userId }, data: { level: newLevel } })
        : updatedUser;

    await tx.xpEvent.create({
      data: {
        userId,
        amount: xpAwarded,
        createdAt: now,
      },
    });
    await tx.missionEvent.create({
      data: {
        userId,
        missionId,
        event: 'completed',
        metadata: {
          elapsedSeconds: Math.max(0, Math.round((now.getTime() - new Date(existingProgress.startedAt).getTime()) / 1000)),
          xpAwarded,
        },
      },
    });

    return {
      alreadyCompleted: false,
      xpAwarded,
      totalXp: finalUser.xp,
      newLevel,
      levelTitle: getLevelTitle(newLevel),
      streak: newStreakCurrent,
      isDailyMission,
      streakIncremented,
      streakFreezeUsed,
      nextMission: nextMission ? { id: nextMission.id, title: nextMission.title } : null,
    };
  });

  if (result.rejected) {
    await logRejectedCompletion(userId, missionId, result.rejected.reason);
    throw new Error(result.rejected.message);
  }

  return result;
}

module.exports = {
  getMissionById,
  startMission,
  revealHint,
  askTux,
  saveProgress,
  recordMissionFailure,
  recordMissionAbandoned,
  recordSudoCommand,
  completeMission,
  getLevelTitle,
};

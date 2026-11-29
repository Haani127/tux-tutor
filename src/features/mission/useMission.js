import { useState, useEffect, useCallback, useRef } from 'react';
import { getStoredToken } from '../../utils/auth';
import { useUserProgress } from '../../context/userProgressStore';
import { estimateMissionXpReward } from '../../utils/progressState';

/**
 * useMission — Coordinates mission data fetching, start recording,
 * progressive hint unlocking, step progress persistence, and idempotent completion.
 */
export function useMission(missionId) {
  const [mission, setMission] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [completedSteps, setCompletedSteps] = useState([]);
  const [revealedHints, setRevealedHints] = useState([]);
  const [totalHints, setTotalHints] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [askTuxUsed, setAskTuxUsed] = useState(0);
  const [isRevealingHint, setIsRevealingHint] = useState(false);
  const [isAskingTux, setIsAskingTux] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const [completionResult, setCompletionResult] = useState(null);
  // { missionId, nonce } — scoped to a mission so a late response from the
  // previous mission can never be used for the current one.
  const [validationNonceState, setValidationNonceState] = useState(null);
  const validationNonceRef = useRef(null);
  const validationNonce =
    validationNonceState?.missionId === missionId ? validationNonceState.nonce : null;

  const userProgress = useUserProgress();
  const userProgressRef = useRef(userProgress);
  useEffect(() => {
    userProgressRef.current = userProgress;
  }, [userProgress]);

  const startTimeRef = useRef(null);
  const startPromiseRef = useRef(null); // { missionId, promise }
  useEffect(() => {
    startTimeRef.current = Date.now();
  }, [missionId]);

  const getHeaders = useCallback(() => {
    const token = getStoredToken();
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  }, []);

  /**
   * Ensure the server has issued a validation nonce for this mission session.
   * Concurrent callers share one in-flight request so two `/start` calls can
   * never race and leave the client holding a nonce the server discarded.
   */
  const ensureValidationNonce = useCallback(async () => {
    const cached = validationNonceRef.current;
    if (cached?.missionId === missionId) return cached.nonce;

    const inFlight = startPromiseRef.current;
    if (inFlight?.missionId === missionId) return inFlight.promise;

    if (!getStoredToken()) return null;

    let promise;
    promise = (async () => {
      try {
        const res = await fetch(`/api/missions/${missionId}/start`, {
          method: 'POST',
          headers: getHeaders(),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || typeof data?.nonce !== 'string' || !data.nonce) {
          console.warn('[useMission] Start recording failed:', data?.error || res.status);
          return null;
        }
        const session = { missionId, nonce: data.nonce };
        validationNonceRef.current = session;
        setValidationNonceState(session);
        return data.nonce;
      } catch (err) {
        console.warn('[useMission] Start recording warning:', err);
        return null;
      } finally {
        if (startPromiseRef.current?.promise === promise) startPromiseRef.current = null;
      }
    })();

    startPromiseRef.current = { missionId, promise };
    return promise;
  }, [missionId, getHeaders]);

  // Fetch mission data & record start
  const fetchMission = useCallback(async () => {
    if (!missionId) return;
    setIsLoading(true);
    setError(null);
    startTimeRef.current = Date.now();

    try {
      const res = await fetch(`/api/missions/${missionId}`, {
        headers: getHeaders(),
      });

      if (!res.ok) {
        throw new Error(`Failed to load mission (${res.status})`);
      }

      const data = await res.json();
      if (!data.success || !data.mission) {
        throw new Error(data.error || 'Invalid mission response');
      }

      const m = data.mission;
      setMission(m);
      setTotalHints(m.totalHints || 0);
      setHintsUsed(m.hintsUsed || 0);
      setAskTuxUsed(m.askTuxUsed || m.userProgress?.askTuxUsed || 0);
      setRevealedHints(m.revealedHints || []);

      if (m.userProgress?.stepsCompleted) {
        setCompletedSteps(m.userProgress.stepsCompleted);
      }

      // Record start on server if user is authenticated. The response carries
      // the per-session validation nonce used by the mission validator.
      await ensureValidationNonce();
    } catch (err) {
      console.error('[useMission] Error loading mission:', err);
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, [missionId, getHeaders, ensureValidationNonce]);

  useEffect(() => {
    fetchMission();
  }, [fetchMission]);

  // Reveal a hint progressively
  const revealHint = useCallback(
    async (hintIndex) => {
      setIsRevealingHint(true);
      try {
        const res = await fetch(`/api/missions/${missionId}/hints/${hintIndex}`, {
          method: 'POST',
          headers: getHeaders(),
        });

        const data = await res.json();
        if (data.success && data.hint) {
          setRevealedHints((prev) => {
            const next = [...prev];
            next[hintIndex] = data.hint;
            return next;
          });
          setHintsUsed(data.hintsUsed || hintIndex + 1);
          return data.hint;
        } else {
          throw new Error(data.error || 'Failed to reveal hint');
        }
      } catch (err) {
        console.error('[useMission] Error revealing hint:', err);
        throw err;
      } finally {
        setIsRevealingHint(false);
      }
    },
    [missionId, getHeaders]
  );

  // Ask Tux for a short, mission-aware hint. Only successful answers count
  // toward the XP penalty; the server records the authoritative total.
  const askTux = useCallback(
    async (question, commands = []) => {
      setIsAskingTux(true);
      try {
        const res = await fetch(`/api/missions/${missionId}/ask-tux`, {
          method: 'POST',
          headers: getHeaders(),
          body: JSON.stringify({ question, commands }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.success) {
          const error = new Error(data.error || 'Tux could not answer just now.');
          error.retryAfter = data.retryAfter;
          throw error;
        }
        setAskTuxUsed(data.askTuxUsed || 0);
        return data.answer;
      } finally {
        setIsAskingTux(false);
      }
    },
    [missionId, getHeaders]
  );

  const recordMissionFailure = useCallback(async () => {
    const token = getStoredToken();
    if (!token) return;
    try {
      await fetch(`/api/missions/${missionId}/failure`, {
        method: 'POST',
        headers: getHeaders(),
      });
      await userProgressRef.current?.refreshUserProgress?.({ silent: true, force: true });
    } catch (err) {
      console.warn('[useMission] Could not record failed attempt:', err);
    }
  }, [missionId, getHeaders]);

  // Save intermediate step progress
  const saveProgress = useCallback(
    async (steps) => {
      setCompletedSteps(steps);
      const token = getStoredToken();
      if (!token) return;

      try {
        await fetch(`/api/missions/${missionId}/progress`, {
          method: 'POST',
          headers: getHeaders(),
          body: JSON.stringify({
            stepsCompleted: steps,
            hintsUsed: revealedHints.length,
          }),
        });
      } catch (err) {
        console.warn('[useMission] Error saving progress:', err);
      }
    },
    [missionId, getHeaders, revealedHints.length]
  );

  // Final mission completion
  const completeMission = useCallback(async (nonceFromValidator) => {
    const cached = validationNonceRef.current;
    const nonce =
      nonceFromValidator || (cached?.missionId === missionId ? cached.nonce : null);
    if (!nonce) {
      throw new Error(
        'Mission session has no validation nonce. Reload the mission and try again.'
      );
    }

    setIsCompleting(true);
    const elapsedSeconds = Math.round((Date.now() - startTimeRef.current) / 1000);
    const progressCtx = userProgressRef.current;

    const alreadyCompleted = mission?.userProgress?.status === 'completed';
    const effectiveHints = Math.max(
      hintsUsed + askTuxUsed,
      revealedHints.length + askTuxUsed,
      (mission?.hintsUsed || 0) + askTuxUsed
    );
    const optimisticXp = alreadyCompleted
      ? 0
      : estimateMissionXpReward(mission?.xpReward, effectiveHints);

    // 1. Optimistically update shared XP & progress state immediately
    const rollbackOptimistic = progressCtx?.applyOptimisticProgress?.({
      missionId: Number(missionId),
      earnedXp: optimisticXp,
      alreadyCompleted,
    });

    try {
      // 2. Complete mission API call
      const res = await fetch(`/api/missions/${missionId}/complete`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          timeElapsedSeconds: elapsedSeconds,
          nonce,
          timezoneOffsetMinutes: new Date().getTimezoneOffset(),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        rollbackOptimistic?.();
        throw new Error(data.error || 'Failed to record completion');
      }

      // Sync exact server-confirmed XP, level, and streak right away
      progressCtx?.syncCompletionResult?.(data, { missionId: Number(missionId) });
      setMission((prev) =>
        prev
          ? {
              ...prev,
              userProgress: {
                ...(prev.userProgress ?? {}),
                status: 'completed',
              },
            }
          : prev
      );

      // 3. Re-fetch full user progress from backend before triggering success animation
      if (progressCtx?.refreshUserProgress) {
        await progressCtx.refreshUserProgress({ silent: true, force: true });
      }

      // 4. Trigger TuxCelebration -> MissionComplete modal
      setCompletionResult(data);
      return data;
    } catch (err) {
      rollbackOptimistic?.();
      // The server rejected our proof (e.g. another tab rotated the nonce).
      // Drop the cached nonce so the next "Check my work" gets a fresh one.
      if (/validation proof/i.test(err?.message || '')) {
        validationNonceRef.current = null;
        setValidationNonceState(null);
      }
      console.error('[useMission] Error completing mission:', err);
      throw err;
    } finally {
      setIsCompleting(false);
    }
  }, [missionId, mission?.xpReward, mission?.hintsUsed, mission?.userProgress?.status, hintsUsed, askTuxUsed, revealedHints.length, getHeaders]);

  return {
    mission,
    isLoading,
    error,
    completedSteps,
    setCompletedSteps,
    revealedHints,
    totalHints,
    hintsUsed,
    askTuxUsed,
    revealHint,
    isRevealingHint,
    askTux,
    isAskingTux,
    recordMissionFailure,
    saveProgress,
    completeMission,
    isCompleting,
    completionResult,
    validationNonce,
    ensureValidationNonce,
    reloadMission: fetchMission,
  };
}

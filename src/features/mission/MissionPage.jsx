import React, { useEffect, useRef } from 'react';
import { useParams, Navigate } from 'react-router-dom';
import { VMProvider } from './vm/VMProvider';
import { useMission } from './useMission';
import MissionWorkspace from './MissionWorkspace';
import BootScreen from './BootScreen';
import { getStoredToken } from '../../utils/auth';
import { apiUrl } from '../../utils/api';

function MissionPageContent({ missionId }) {
  const {
    mission,
    isLoading,
    error,
    errorKind,
    completedSteps,
    setCompletedSteps,
    revealedHints,
    totalHints,
    hintsUsed,
    askTuxUsed,
    askTux,
    revealHint,
    isRevealingHint,
    recordMissionFailure,
    saveProgress,
    completeMission,
    completionResult,
    validationNonce,
    ensureValidationNonce,
    reloadMission,
  } = useMission(missionId);
  const completedRef = useRef(false);
  useEffect(() => { completedRef.current = Boolean(completionResult); }, [completionResult]);

  useEffect(() => () => {
    const token = getStoredToken();
    if (completedRef.current || !token || !missionId) return;
    fetch(apiUrl(`/api/missions/${missionId}/abandoned`), {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      keepalive: true,
    }).catch(() => {});
  }, [missionId]);

  if (isLoading) {
    return <BootScreen progress="Loading mission briefing..." />;
  }

  if (error || !mission) {
    const timedOut = errorKind === 'timeout';
    return (
      <BootScreen
        error={{
          title: timedOut ? 'Still starting up' : 'Mission Not Found',
          message: error || `Mission #${missionId} could not be loaded.`,
          hint: timedOut
            ? 'The learning server took too long to answer. Retry, or head back to the learning path.'
            : 'Verify the mission exists or return to the learning path.',
        }}
        onRetry={reloadMission}
        retryLabel="Retry loading mission"
      />
    );
  }

  return (
    <MissionWorkspace
      mission={mission}
      completedSteps={completedSteps}
      setCompletedSteps={setCompletedSteps}
      revealedHints={revealedHints}
      totalHints={totalHints}
      hintsUsed={hintsUsed}
      askTuxUsed={askTuxUsed}
      onAskTux={askTux}
      onRevealHint={revealHint}
      isRevealingHint={isRevealingHint}
      onRecordFailure={recordMissionFailure}
      onSaveProgress={saveProgress}
      onCompleteMission={completeMission}
      completionResult={completionResult}
      validationNonce={validationNonce}
      onEnsureValidationNonce={ensureValidationNonce}
    />
  );
}

/**
 * MissionPage — Fullscreen route entry for /missions/:id.
 * Wraps content with the CheerpX VMProvider context.
 */
export default function MissionPage() {
  const { id } = useParams();
  const missionId = parseInt(id, 10);

  if (isNaN(missionId)) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <VMProvider missionId={missionId}>
      <MissionPageContent missionId={missionId} />
    </VMProvider>
  );
}

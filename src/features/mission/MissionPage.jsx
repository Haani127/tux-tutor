import React, { useEffect, useRef } from 'react';
import { useParams, Navigate } from 'react-router-dom';
import { VMProvider } from './vm/VMProvider';
import { useMission } from './useMission';
import MissionWorkspace from './MissionWorkspace';
import BootScreen from './BootScreen';
import { getStoredToken } from '../../utils/auth';

function MissionPageContent({ missionId }) {
  const {
    mission,
    isLoading,
    error,
    completedSteps,
    setCompletedSteps,
    revealedHints,
    totalHints,
    askTuxUsed,
    revealHint,
    isRevealingHint,
    askTux,
    isAskingTux,
    recordMissionFailure,
    saveProgress,
    completeMission,
    completionResult,
    validationNonce,
    ensureValidationNonce,
  } = useMission(missionId);
  const completedRef = useRef(false);
  useEffect(() => { completedRef.current = Boolean(completionResult); }, [completionResult]);

  useEffect(() => () => {
    const token = getStoredToken();
    if (completedRef.current || !token || !missionId) return;
    fetch(`/api/missions/${missionId}/abandoned`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      keepalive: true,
    }).catch(() => {});
  }, [missionId]);

  if (isLoading) {
    return <BootScreen progress="Loading mission briefing..." />;
  }

  if (error || !mission) {
    return (
      <BootScreen
        error={{
          title: 'Mission Not Found',
          message: error || `Mission #${missionId} could not be loaded.`,
          hint: 'Verify the mission exists or return to the learning path.',
        }}
        onRetry={() => window.location.reload()}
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
      askTuxUsed={askTuxUsed}
      onRevealHint={revealHint}
      isRevealingHint={isRevealingHint}
      onAskTux={askTux}
      isAskingTux={isAskingTux}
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

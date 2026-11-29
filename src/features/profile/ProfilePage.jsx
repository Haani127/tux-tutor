import { useEffect, useMemo, useState } from 'react';
import AppShell from '../../components/layout/AppShell';
import { useAuth } from '../../context/AuthContext';
import { useUserProgress } from '../../context/userProgressStore';
import { apiFetch } from '../../utils/apiClient';
import LearningProfile from './LearningProfile';

export default function ProfilePage() {
  const { currentUser } = useAuth();
  const progress = useUserProgress();
  const [isPublic, setIsPublic] = useState(false);
  const [activity, setActivity] = useState([]);
  const [activityLoading, setActivityLoading] = useState(true);

  const userId = currentUser?.id;
  useEffect(() => {
    // Wait for a hydrated, authenticated session before loading auxiliary
    // profile data. On a hard refresh the token/auth state settles async; a
    // raw fetch fired too early gets a 401 and leaves the heatmap empty.
    if (!userId) { setActivityLoading(false); return undefined; }

    const controller = new AbortController();
    const load = async () => {
      try {
        const [settings, activityData] = await Promise.all([
          // handleUnauthorized:false keeps a transient auxiliary 401 from
          // tearing down an otherwise valid session (shared client still
          // sends the current stored token consistently with all API calls).
          apiFetch('/api/user/settings', { signal: controller.signal, handleUnauthorized: false }),
          apiFetch('/api/user/activity', { signal: controller.signal, handleUnauthorized: false }),
        ]);
        if (controller.signal.aborted) return;
        if (settings?.settings) setIsPublic(settings.settings.profileIsPublic !== false);
        setActivity(Array.isArray(activityData?.activity) ? activityData.activity : []);
      } catch {
        // Keep the last good activity data; don't blank the heatmap on a
        // transient failure. Auth-level 401s are handled globally in App.
      } finally {
        if (!controller.signal.aborted) setActivityLoading(false);
      }
    };
    load();
    return () => controller.abort();
    // Re-run when the signed-in identity or user progress changes (e.g., right
    // after a mission is submitted/completed) so the heatmap reflects the
    // latest real activity data without a manual reload.
  }, [userId, progress]);

  const user = progress?.user;
  const worlds = progress?.worlds ?? [];
  const userStats = useMemo(() => ({
    level: Math.max(1, Number(user?.level ?? currentUser?.level) || 1),
    xp: Number(user?.xp ?? currentUser?.xp) || 0,
    currentStreak: progress?.streak?.current ?? 0,
    bestStreak: progress?.streak?.best ?? 0,
    bossesDefeated: worlds.filter((world) => world.boss?.status === 'completed').length,
    totalBosses: worlds.filter((world) => world.boss).length,
    worlds,
    missionStats: progress?.data?.missionStats ?? [],
    sudoCount: progress?.data?.sudoCount ?? 0,
    failureCount: progress?.data?.failureCount ?? 0,
    nightOwl: progress?.data?.nightOwl === true,
  }), [currentUser?.level, currentUser?.xp, progress?.data, progress?.streak, user?.level, user?.xp, worlds]);

  const missionsCompleted = progress?.stats?.missionsCompleted ?? 0;
  const commands = useMemo(() => {
    const unique = new Map();
    for (const world of worlds) for (const mission of world.missions ?? []) {
      const command = typeof mission.command === 'string' ? mission.command.trim() : mission.command;
      if (mission.status === 'completed' && command && !unique.has(command)) unique.set(command, { command, missionTitle: mission.title });
    }
    return [...unique.values()];
  }, [worlds]);

  const profile = {
    ...currentUser,
    ...user,
    username: user?.username ?? currentUser?.username,
    displayName: user?.displayName ?? currentUser?.displayName ?? currentUser?.name,
    email: currentUser?.email ?? user?.email,
    level: userStats.level,
    xp: userStats.xp,
    streak: progress?.streak?.current ?? 0,
    bestStreak: progress?.streak?.best ?? 0,
    leaderboardRank: progress?.leaderboardRank,
    missionsCompleted,
    worlds,
    commands,
    userStats,
  };

  return <AppShell><LearningProfile profile={profile} activity={activity} activityLoading={activityLoading} privateView isPublic={isPublic} loading={Boolean(progress?.loading && !progress?.user)} /></AppShell>;
}

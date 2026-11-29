import React, { useMemo } from 'react';
import { Award } from 'lucide-react';
import AchievementArtwork from '../../components/ui/AchievementArtwork';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import { badges as badgeCatalogue } from '../badges/badgeData';
import EmptyState from '../../components/EmptyState';
import { useNavigate } from 'react-router-dom';
import styles from './ProfilePage.module.css';

/**
 * ProfileBadges — earned vs locked badge showcase for the learning profile.
 *
 * - When `userStats` is provided the earned/locked split is derived live from
 *   the shared badge catalogue rules (checkEarned / getProgress).
 * - When only `earnedIds` are provided (public profile), earned badges come
 *   from the server-side achievement records and the rest are shown locked.
 */
export default function ProfileBadges({ userStats = null, earnedIds = [] }) {
  const navigate = useNavigate();
  const derived = useMemo(() => {
    const earnedSet = new Set(earnedIds || []);
    return badgeCatalogue.map((badge) => {
      const earned = userStats
        ? Boolean(badge.checkEarned?.(userStats))
        : earnedSet.has(badge.id);
      const progress = userStats && !earned ? badge.getProgress?.(userStats) : null;
      return { badge, earned, progress };
    });
  }, [userStats, earnedIds]);

  const earnedBadges = derived.filter((entry) => entry.earned);
  const lockedBadges = derived.filter((entry) => !entry.earned);
  const hasAny = earnedBadges.length > 0 || lockedBadges.length > 0;

  return (
    <section className={styles.section} aria-labelledby="profile-badges-heading">
      <div className={styles.sectionHeader}>
        <div>
          <h2 id="profile-badges-heading">Badges</h2>
          <p>
            {earnedBadges.length} of {derived.length} earned
            {earnedBadges.length === 0 ? ' — no badges yet' : ''}
          </p>
        </div>
        <Award size={20} className={styles.sectionIcon} aria-hidden="true" />
      </div>

      {earnedBadges.length ? (
        <div className={styles.badgeGrid}>
          {earnedBadges.map(({ badge }) => (
            <Card
              key={badge.id}
              padding="md"
              className={styles.badgeCard}
            >
              <AchievementArtwork badge={badge} earned size="xs" />
              <div className={styles.badgeBody}>
                <h3 className={styles.badgeName}>{badge.name}</h3>
                <p className={styles.badgeDescription}>{badge.description}</p>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          title="No badges yet"
          description="Complete your first mission to earn your first badge."
          overline="Badges"
          action={
            <Button variant="primary" size="sm" onClick={() => navigate('/dashboard')}>
              Start learning
            </Button>
          }
        />
      )}

      {lockedBadges.length ? (
        <div className={styles.lockedBlock}>
          <h3 className={styles.lockedHeading}>Locked badges</h3>
          <div className={styles.badgeGrid}>
            {lockedBadges.map(({ badge, progress }) => (
              <Card
                key={badge.id}
                padding="md"
                className={`${styles.badgeCard} ${styles.badgeCardLocked}`}
              >
                <AchievementArtwork badge={badge} earned={false} size="xs" />
                <div className={styles.badgeBody}>
                  <h3 className={styles.badgeName}>{badge.name}</h3>
                  <p className={styles.badgeDescription}>{badge.description}</p>
                  {progress ? (
                    <p className={styles.badgeProgress}>{progress.label}</p>
                  ) : null}
                </div>
              </Card>
            ))}
          </div>
        </div>
      ) : null}

      {!hasAny ? (
        <p className={styles.sectionEmpty}>Badges will appear here as you progress.</p>
      ) : null}
    </section>
  );
}

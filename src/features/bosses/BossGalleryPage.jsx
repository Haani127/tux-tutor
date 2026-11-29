import { ArrowRight, Check, LockKeyhole, ShieldAlert, Trophy } from 'lucide-react';
import { Link } from 'react-router-dom';
import AppShell from '../../components/layout/AppShell';
import Card from '../../components/ui/Card';
import Skeleton from '../../components/ui/Skeleton';
import { useUserProgress } from '../../context/userProgressStore';
import { WORLD_THEMES } from '../dashboard/path/worldThemes';
import styles from './BossGalleryPage.module.css';

/**
 * Loading placeholder that mirrors the real boss card DOM exactly — same Card
 * wrapper, padding, world-accent border/background, and section classes — so
 * swapping skeletons for real data does not shift the layout.
 */
function SkeletonBossCard({ accent }) {
  return (
    <Card
      as="article"
      padding="lg"
      className={styles.card}
      style={{ '--boss-accent': accent }}
      data-state="loading"
      aria-hidden="true"
    >
      <div className={styles.cardTop}>
        <span className={styles.icon}><Skeleton width={20} height={20} radius={6} /></span>
        <Skeleton width={66} height={12} radius={6} />
      </div>

      <p className={styles.worldLabel}><Skeleton width={62} height={11} radius={5} /></p>
      <h2><Skeleton width="78%" height={22} radius={8} /></h2>
      <p className={styles.description}><Skeleton width="100%" height={12} radius={6} /></p>

      <div className={styles.requirements}>
        <div className={styles.requirementHeading}>
          <Skeleton width={104} height={11} radius={5} />
          <Skeleton width={26} height={11} radius={5} />
        </div>
        <ul>
          {['82%', '66%', '74%'].map((width, index) => (
            <li key={index}>
              <span className={styles.dot} aria-hidden="true" />
              <Skeleton width={width} height={17} radius={5} />
            </li>
          ))}
        </ul>
      </div>

      <span className={styles.challenge}><Skeleton width={74} height={12} radius={999} /></span>
    </Card>
  );
}

export default function BossGalleryPage() {
  const progress = useUserProgress();
  const worlds = progress?.worlds ?? [];
  const loading = Boolean(progress?.loading && worlds.length === 0);

  return (
    <AppShell>
      <main className={styles.page}>
        <header className={styles.header}>
          <span className={styles.eyebrow}>FINAL TRIALS</span>
          <h1>Boss challenges</h1>
          <p>Combine each world’s Linux skills in a staged terminal challenge.</p>
        </header>

        {loading ? (
          <div
            className={styles.grid}
            role="status"
            aria-busy="true"
            aria-label="Loading your boss challenges…"
          >
            {[1, 2, 3].map((id) => (
              <SkeletonBossCard key={id} accent={(WORLD_THEMES[id] ?? WORLD_THEMES[1]).accent} />
            ))}
          </div>
        ) : (
          <div className={styles.grid}>
            {worlds.map((world) => {
              if (!world.boss) return null;
              const theme = WORLD_THEMES[world.id] ?? WORLD_THEMES[1];
              const state = world.boss.status === 'completed'
                ? 'defeated'
                : world.boss.status === 'current'
                  ? 'unlocked'
                  : 'locked';
              const completedMissions = world.missions.filter((mission) => mission.status === 'completed');
              const requiredCount = world.missions.length;
              const completedCount = completedMissions.length;

              return (
                <Card
                  as="article"
                  key={world.id}
                  padding="lg"
                  className={`${styles.card} ${state === 'locked' ? styles.locked : ''}`}
                  style={{ '--boss-accent': theme.accent }}
                  data-state={state}
                >
                  <div className={styles.cardTop}>
                    <span className={styles.icon} aria-hidden="true">
                      {state === 'locked' ? <LockKeyhole size={20} /> : state === 'defeated' ? <Trophy size={20} /> : <ShieldAlert size={20} />}
                    </span>
                    <span className={styles.state}>{state === 'defeated' ? 'Defeated' : state === 'unlocked' ? 'Unlocked' : 'Locked'}</span>
                  </div>
                  <p className={styles.worldLabel}>WORLD {String(world.orderIndex).padStart(2, '0')}</p>
                  <h2>{world.name} boss</h2>
                  <p className={styles.description}>A three stage assessment of the tools and habits from {world.name}.</p>

                  <div className={styles.requirements}>
                    <div className={styles.requirementHeading}>
                      <span>Required missions</span>
                      <span>{completedCount}/{requiredCount}</span>
                    </div>
                    <ul>
                      {world.missions.map((mission) => (
                        <li key={mission.id} className={mission.status === 'completed' ? styles.requirementDone : ''}>
                          {mission.status === 'completed' ? <Check size={13} aria-hidden="true" /> : <span className={styles.dot} aria-hidden="true" />}
                          <span>{mission.title}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {state === 'locked' ? (
                    <span className={styles.lockedAction}>{requiredCount - completedCount} missions left to unlock</span>
                  ) : (
                    <Link className={styles.challenge} to={`/missions/${world.boss.id}`}>
                      {state === 'defeated' ? 'Challenge again' : 'Challenge'}
                      <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </main>
    </AppShell>
  );
}

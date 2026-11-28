import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { Award, ArrowUpRight, Flame, Medal, Settings2, Trophy, UserRound, Zap } from 'lucide-react';
import Avatar from '../../components/ui/Avatar';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import Skeleton from '../../components/ui/Skeleton';
import { formatDisplayName } from '../../utils/user';
import { XP_PER_LEVEL, calculateXpToNext } from '../../utils/progressState';
import { levelLabel, levelTitle } from '../../utils/levels';
import { getWorldTheme } from '../dashboard/path/worldThemes';
import { buildActivityMonths, flattenActivityDays, getHeatmapLevel, ACTIVITY_WINDOW_DAYS } from '../../utils/activityHeatmap';
import ProfileBadges from './ProfileBadges';
import ShareMenu from './ShareMenu';
import styles from './ProfilePage.module.css';

const numberFormat = new Intl.NumberFormat();

function dayLabel(key) {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function Section({ id, eyebrow, title, detail, icon: Icon, children }) {
  return (
    <section className={styles.section} aria-labelledby={id}>
      <div className={styles.sectionHeader}>
        <div>
          {eyebrow ? <span className={styles.eyebrow}>{eyebrow}</span> : null}
          <h2 id={id}>{title}</h2>
          {detail ? <p>{detail}</p> : null}
        </div>
        {Icon ? <Icon size={20} className={styles.sectionIcon} aria-hidden="true" /> : null}
      </div>
      {children}
    </section>
  );
}

function Activity({ activity, loading }) {
  const heatmap = useMemo(() => buildActivityMonths(activity, { months: 12 }), [activity]);
  const days = useMemo(() => flattenActivityDays(heatmap), [heatmap]);
  const activeDays = useMemo(() => [...activity].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8), [activity]);
  const totalXp = days.reduce((sum, day) => sum + (Number(day.xp) || 0), 0);

  if (loading) return <div className={styles.activitySkeleton} role="status" aria-label="Loading learning activity"><Skeleton width="100%" height={128} radius={16} /></div>;

  return (
    <>
      <div className={styles.activityCard}>
        <div className={styles.heatmapSummary}>
          <span className={styles.heatmapTotal}>{numberFormat.format(totalXp)} <span>XP earned</span></span>
          <span className={styles.heatmapLegend} aria-hidden="true"><span>Less</span>{[0, 1, 2, 3].map((level) => <i key={level} data-level={level} />)}<span>More</span></span>
        </div>
        {activity.length ? (
          <div className={styles.heatmapScroll}>
            <div className={styles.heatmap} role="img" aria-label={`Learning activity over the last ${ACTIVITY_WINDOW_DAYS} days. ${activity.length} active days and ${numberFormat.format(totalXp)} XP earned.`}>
              <div className={styles.weekdayLabels} aria-hidden="true"><span>Sun</span><span>Tue</span><span>Thu</span></div>
              {heatmap.map((month) => (
                <div className={styles.heatmapMonth} key={month.key}>
                  <span className={styles.heatmapMonthLabel}>{month.label}</span>
                  <div className={styles.heatmapWeeks}>
                    {month.weeks.map((week, weekIndex) => <div className={styles.heatmapWeek} key={weekIndex}>
                      {week.map((cell, dayIndex) => <span key={`${weekIndex}-${dayIndex}`} className={styles.heatmapCell} data-level={getHeatmapLevel(cell?.xp)} title={cell ? `${dayLabel(cell.date)} · ${cell.xp} XP` : undefined} />)}
                    </div>)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : <div className={styles.emptyState}>Your first study day will appear here. Complete a mission to get started.</div>}
      </div>
      {activeDays.length ? <div className={styles.feed} aria-label="Recent activity">
        {activeDays.map((entry) => <div className={styles.feedItem} key={entry.date}>
          <span className={styles.feedMarker} aria-hidden="true" />
          <span className={styles.feedDate}>{dayLabel(entry.date)}</span>
          <span className={styles.feedXp}>+{numberFormat.format(Math.round(entry.xp))} XP</span>
        </div>)}
      </div> : null}
    </>
  );
}

function WorldProgress({ worlds }) {
  const reduceMotion = useReducedMotion();
  return worlds.length ? <div className={styles.worldList}>
    {worlds.map((world) => {
      const completed = Number(world.completedMissions ?? (world.missions ?? []).filter((mission) => mission.status === 'completed').length);
      const total = Number(world.totalMissions ?? (world.missions ?? []).length);
      const percent = Math.max(0, Math.min(100, Number(world.progress ?? (total ? completed / total * 100 : 0))));
      const theme = getWorldTheme(world.orderIndex);
      return <article className={styles.worldCard} key={world.id ?? `${world.orderIndex}-${world.name}`} style={{ '--world-accent': theme.accent }}>
        <div className={styles.worldTop}><span className={styles.worldNumber}>World {String(world.orderIndex).padStart(2, '0')}</span><span className={styles.worldPercent}>{Math.round(percent)}%</span></div>
        <h3 className={styles.worldName}>{world.name}</h3>
        <div className={styles.worldBar} role="progressbar" aria-label={`${world.name} progress`} aria-valuenow={Math.round(percent)} aria-valuemin="0" aria-valuemax="100"><motion.div className={styles.worldBarFill} initial={{ width: reduceMotion ? `${percent}%` : 0 }} animate={{ width: `${percent}%` }} transition={{ duration: reduceMotion ? 0 : 0.65, ease: [0.22, 1, 0.36, 1] }} /></div>
        <div className={styles.worldFoot}><span>{completed} of {total} missions</span><span>{percent === 100 ? 'Complete' : 'In progress'}</span></div>
      </article>;
    })}
  </div> : <div className={styles.emptyState}>Your worlds will appear here as you begin learning.</div>;
}

function Stat({ label, value, icon: Icon, hint }) {
  return <div className={styles.stat}><span className={styles.statIcon}><Icon size={17} aria-hidden="true" /></span><span className={styles.statLabel}>{label}</span><span className={styles.statValue}>{value}</span><span className={styles.statHint}>{hint}</span></div>;
}

export default function LearningProfile({ profile, activity = [], activityLoading = false, privateView = false, loading = false, isPublic = true }) {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const displayName = formatDisplayName({ displayName: profile.displayName, name: profile.name, username: profile.username }) || profile.displayName || profile.username || 'Tux Learner';
  const username = profile.username || 'tux-learner';
  const level = Math.max(1, Number(profile.level) || 1);
  const xp = Math.max(0, Number(profile.xp) || 0);
  const withinLevelXp = Math.max(0, xp - (level - 1) * XP_PER_LEVEL);
  const xpToNext = calculateXpToNext(xp);
  const worlds = profile.worlds ?? [];
  const commands = profile.commands ?? [];
  const earnedBadgeIds = useMemo(() => (profile.badges ?? []).map((badge) => typeof badge === 'string' ? badge : badge.id), [profile.badges]);
  const motionProps = reduceMotion ? {} : { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1] } };
  const shareUrl = typeof window === 'undefined' ? '' : `${window.location.origin}/u/${encodeURIComponent(username)}`;

  if (loading) return <main className={styles.page} aria-busy="true" aria-label="Loading profile">
    <Skeleton width={130} height={12} /><Skeleton width="52%" height={62} radius={12} /><Skeleton width="100%" height={210} radius={24} /><div className={styles.statsGrid}>{Array.from({ length: 5 }, (_, index) => <Skeleton key={index} height={116} radius={18} />)}</div><Skeleton width="100%" height={190} radius={24} />
  </main>;

  return <motion.main className={styles.page} {...motionProps}>
    <header className={styles.hero}>
      <div className={styles.heroMain}>
        <Avatar name={displayName} src={profile.avatarUrl} size={104} className={styles.avatar} />
        <div className={styles.heroIdentity}>
          <span className={styles.eyebrow}>{privateView ? 'Learning profile' : 'Tux Tutor learner'}</span>
          <h1 className={styles.pageTitle}><span>{displayName.split(' ')[0]}</span>{displayName.includes(' ') ? <span className={styles.titleLight}> {displayName.split(' ').slice(1).join(' ')}</span> : null}</h1>
          <div className={styles.handleLine}><span>@{username}</span><span className={styles.handleDot} aria-hidden="true" /><span className={styles.rankText}>{levelTitle(level)} rank</span></div>
          <div className={styles.levelRow}><span className={styles.levelBadge}>Level {level}</span><span className={styles.rankPill}><Medal size={14} aria-hidden="true" />{levelLabel(level)}</span></div>
        </div>
      </div>
      <div className={styles.heroActions}>
        {privateView ? <><Button variant="secondary" size="md" onClick={() => navigate('/settings#profile')}><UserRound size={16} aria-hidden="true" />Edit profile</Button><Button variant="secondary" size="md" onClick={() => navigate('/settings')}><Settings2 size={16} aria-hidden="true" />Settings</Button></> : <Button variant="primary" size="md" onClick={() => navigate('/register')}>Start learning <ArrowUpRight size={16} aria-hidden="true" /></Button>}
        {(!privateView || isPublic) ? <ShareMenu
          url={shareUrl}
          label="Share profile"
          cardData={{
            name: displayName || username,
            rank: profile.leaderboardRank,
            level,
            xp,
            streak: profile.streak,
            worldCompleted: (worlds.find((world) => world.boss?.status === 'completed') || {}).name,
          }}
        /> : null}
      </div>
      <Card padding="lg" className={styles.xpCard}>
        <div className={styles.xpTop}><div><span className={styles.xpEyebrow}><Zap size={14} aria-hidden="true" /> Your next milestone</span><h2>Level {level + 1}</h2></div><span className={styles.xpRemaining}>{numberFormat.format(xpToNext)} XP <span>to go</span></span></div>
        <div className={styles.xpTrack} role="progressbar" aria-label={`${withinLevelXp} of ${XP_PER_LEVEL} XP toward level ${level + 1}`} aria-valuenow={withinLevelXp} aria-valuemin="0" aria-valuemax={XP_PER_LEVEL}><motion.div className={styles.xpFill} initial={{ width: reduceMotion ? `${Math.min(100, (withinLevelXp / XP_PER_LEVEL) * 100)}%` : 0 }} animate={{ width: `${Math.min(100, (withinLevelXp / XP_PER_LEVEL) * 100)}%` }} transition={{ duration: reduceMotion ? 0 : 0.8, ease: [0.22, 1, 0.36, 1] }} /></div>
        <div className={styles.xpFoot}><span>{numberFormat.format(withinLevelXp)} XP in this level</span><span>{numberFormat.format(XP_PER_LEVEL)} XP total</span></div>
        {privateView && profile.email ? <div className={styles.emailLine}><span>Email</span><span>{profile.email}</span></div> : null}
      </Card>
    </header>

    <section className={styles.statsGrid} aria-label="Learning statistics">
      <Stat label="Current streak" value={numberFormat.format(profile.streak ?? 0)} icon={Flame} hint="days" />
      <Stat label="Best streak" value={numberFormat.format(profile.bestStreak ?? 0)} icon={Trophy} hint="days" />
      <Stat label="Total XP" value={numberFormat.format(xp)} icon={Zap} hint="earned" />
      <Stat label="Missions" value={numberFormat.format(profile.missionsCompleted ?? 0)} icon={Award} hint="completed" />
      <Stat label="Leaderboard" value={profile.leaderboardRank ? `#${numberFormat.format(profile.leaderboardRank)}` : '—'} icon={Medal} hint="all-time rank" />
    </section>

    <Section id="profile-activity" eyebrow="Consistency" title="A year in motion" detail="Every day you put your skills to work." icon={Flame}><Activity activity={activity} loading={activityLoading} /></Section>
    <Section id="profile-worlds" eyebrow="Learning path" title="Worlds explored" detail="Progress through the Linux learning path." icon={Trophy}><WorldProgress worlds={worlds} /></Section>
    <ProfileBadges userStats={privateView ? profile.userStats : null} earnedIds={earnedBadgeIds} />
    <Section id="profile-commands" eyebrow="In the terminal" title="Commands learned" detail={`${commands.length} ${commands.length === 1 ? 'command' : 'commands'} from completed missions.`} icon={Zap}>
      {commands.length ? <div className={styles.commandsList}>{commands.map((entry) => <div className={styles.commandChip} key={entry.command}><code>{entry.command}</code>{entry.missionTitle ? <span>{entry.missionTitle}</span> : null}</div>)}</div> : <div className={styles.emptyState}>No commands yet. Complete your first mission to start your collection.</div>}
    </Section>
    {!privateView ? <div className={styles.joinCard}><div><span className={styles.eyebrow}>Your turn</span><h2>Build a learning streak of your own.</h2><p>Practice Linux one mission at a time with Tux by your side.</p></div><Button variant="primary" size="lg" onClick={() => navigate('/register')}>Start learning with Tux Tutor <ArrowUpRight size={17} aria-hidden="true" /></Button></div> : null}
  </motion.main>;
}

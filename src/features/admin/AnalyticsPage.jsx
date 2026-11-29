import { useEffect, useState } from 'react';
import { Activity, Clock3, Lightbulb, ShieldAlert, Users } from 'lucide-react';
import Spinner from '../../components/ui/Spinner';
import AppShell from '../../components/layout/AppShell';
import Card from '../../components/ui/Card';
import { getStoredToken } from '../../utils/auth';
import { API_BASE } from '../../utils/api';
import styles from './AnalyticsPage.module.css';

function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '—';
  if (seconds < 60) return `${seconds}s`;
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

export default function AnalyticsPage() {
  const [days, setDays] = useState(30);
  const [analytics, setAnalytics] = useState(null);
  const [state, setState] = useState('loading');

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${API_BASE}/api/admin/analytics?days=${days}`, {
      signal: controller.signal,
      headers: { Authorization: `Bearer ${getStoredToken() || ''}` },
      cache: 'no-store',
    }).then(async (response) => {
      const data = await response.json().catch(() => ({}));
      if (response.status === 403) throw new Error('Admin access is required to view analytics.');
      if (!response.ok || !data.success) throw new Error(data.error || 'Analytics could not be loaded.');
      return data.analytics;
    }).then((data) => { if (!controller.signal.aborted) { setAnalytics(data); setState('ready'); } })
      .catch((error) => { if (!controller.signal.aborted) { setAnalytics(null); setState(error.message.includes('Admin access') ? 'denied' : 'error'); } });
    return () => controller.abort();
  }, [days]);

  return (
    <AppShell>
      <main className={styles.page}>
        <header className={styles.header}>
          <div><span className={styles.eyebrow}>ADMINISTRATION</span><h1>Learning analytics</h1><p>Mission completion and activity signals.</p></div>
          <label className={styles.range}>Time range
            <select value={days} onChange={(event) => { setState('loading'); setDays(Number(event.target.value)); }}>
              <option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option>
            </select>
          </label>
        </header>

        {state === 'loading' && <div className={styles.status} role="status"><Spinner size="sm" />Loading analytics…</div>}
        {(state === 'denied' || state === 'error') && <Card padding="lg" className={styles.notice} role="alert"><ShieldAlert size={20} /><div><h2>{state === 'denied' ? 'Admin access required' : 'Analytics unavailable'}</h2><p>{state === 'denied' ? 'Ask an administrator to grant your account the admin role.' : 'Try again after the analytics service is available.'}</p></div></Card>}

        {state === 'ready' && analytics && <>
          <div className={styles.summaryGrid}>
            <Card padding="md" className={styles.summary}><Activity size={17} /><span>Tracked missions</span><strong>{analytics.missions.length}</strong></Card>
            <Card padding="md" className={styles.summary}><Users size={17} /><span>Active today</span><strong>{analytics.dailyActiveUsers.at(-1)?.users ?? 0}</strong></Card>
            <Card padding="md" className={styles.summary}><Lightbulb size={17} /><span>Hints used</span><strong>{analytics.missions.reduce((sum, mission) => sum + mission.hints, 0)}</strong></Card>
            <Card padding="md" className={styles.summary}><Clock3 size={17} /><span>Timed completions</span><strong>{analytics.missions.reduce((sum, mission) => sum + mission.completionSeconds.length, 0)}</strong></Card>
          </div>

          <Card padding="lg" className={styles.section}>
            <div className={styles.sectionHeading}><h2>Mission completion and drop-off</h2><span>Average completion time is calculated from server events.</span></div>
            <div className={styles.tableWrap}><table><thead><tr><th>Mission</th><th>Starts</th><th>Completions</th><th>Rate</th><th>Drop-off</th><th>Avg. time</th><th>Hints</th></tr></thead>
              <tbody>{analytics.missions.map((mission) => <tr key={mission.missionId}><td><strong>{mission.title}</strong><small>{mission.world}</small></td><td>{mission.starts}</td><td>{mission.completions}</td><td>{mission.completionRate}%</td><td>{mission.dropOff}</td><td>{formatTime(mission.averageSeconds)}</td><td>{mission.hints}</td></tr>)}</tbody>
            </table></div>
          </Card>

          <div className={styles.lowerGrid}>
            <Card padding="lg" className={styles.section}><div className={styles.sectionHeading}><h2>Common failures</h2><span>Rejected validation and failed checks.</span></div>
              {analytics.commonFailures.length ? <ul className={styles.failureList}>{analytics.commonFailures.slice(0, 8).map((failure) => <li key={failure.reason}><span>{failure.reason.replaceAll('_', ' ')}</span><strong>{failure.count}</strong></li>)}</ul> : <p className={styles.empty}>No failures recorded in this range.</p>}
            </Card>
            <Card padding="lg" className={styles.section}><div className={styles.sectionHeading}><h2>Daily active learners</h2><span>Unique learners with a mission event.</span></div>
              <ul className={styles.activityList}>{analytics.dailyActiveUsers.slice(-14).map((day) => <li key={day.date}><time dateTime={day.date}>{day.date.slice(5)}</time><span className={styles.activityTrack}><span style={{ width: `${Math.min(100, day.users * 12)}%` }} /></span><strong>{day.users}</strong></li>)}</ul>
            </Card>
          </div>
        </>}
      </main>
    </AppShell>
  );
}

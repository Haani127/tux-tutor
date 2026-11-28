import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { LockKeyhole } from 'lucide-react';
import AppShell from '../../components/layout/AppShell';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import Skeleton from '../../components/ui/Skeleton';
import { API_BASE } from '../../utils/api';
import LearningProfile from './LearningProfile';
import styles from './ProfilePage.module.css';

export default function PublicProfilePage() {
  const { username } = useParams();
  const [profile, setProfile] = useState(null);
  const [activity, setActivity] = useState([]);
  const [activityLoading, setActivityLoading] = useState(true);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    setProfile(null);
    setActivity([]);
    setActivityLoading(true);
    const path = encodeURIComponent(username || '');
    fetch(`${API_BASE}/api/users/${path}/public`, { cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data.success || !data.profile) throw new Error(data.error || 'Profile not found.');
        return data.profile;
      })
      .then((data) => { if (!controller.signal.aborted) { setProfile(data); setStatus('ready'); } })
      .catch((error) => { if (!controller.signal.aborted) setStatus(error.message === 'Profile not found.' ? 'missing' : 'error'); });

    fetch(`${API_BASE}/api/users/${path}/activity`, { cache: 'no-store', signal: controller.signal })
      .then(async (response) => response.ok ? response.json() : null)
      .then((data) => { if (!controller.signal.aborted) setActivity(Array.isArray(data?.activity) ? data.activity : []); })
      .catch(() => {})
      .finally(() => { if (!controller.signal.aborted) setActivityLoading(false); });
    return () => controller.abort();
  }, [username]);

  useEffect(() => {
    if (status !== 'ready' || !profile) return undefined;
    const title = `${profile.displayName || profile.username} — Tux Tutor`;
    const description = `Linux learning progress: Level ${profile.level || 1}, ${(Number(profile.xp) || 0).toLocaleString()} XP, and ${profile.streak || 0} day streak.`;
    const pageUrl = window.location.href;
    const imageUrl = `${window.location.origin}/tux-tutor-og.svg`;
    document.title = title;
    const previous = [];
    const setMeta = (key, content, attribute = 'property') => {
      let element = document.head.querySelector(`meta[${attribute}="${key}"]`);
      const created = !element;
      if (!element) {
        element = document.createElement('meta');
        element.setAttribute(attribute, key);
        document.head.appendChild(element);
      }
      previous.push({ element, created, content: element.getAttribute('content') });
      element.setAttribute('content', content);
    };
    setMeta('og:type', 'profile');
    setMeta('og:title', title);
    setMeta('og:description', description);
    setMeta('og:url', pageUrl);
    setMeta('og:image', imageUrl);
    setMeta('twitter:card', 'summary_large_image', 'name');
    setMeta('twitter:title', title, 'name');
    setMeta('twitter:description', description, 'name');
    setMeta('twitter:image', imageUrl, 'name');
    return () => {
      previous.forEach(({ element, created, content }) => {
        if (created) element.remove();
        else if (content === null) element.removeAttribute('content');
        else element.setAttribute('content', content);
      });
    };
  }, [status, profile]);

  return <AppShell>
    {status === 'ready' && profile ? <LearningProfile profile={profile} activity={activity} activityLoading={activityLoading} /> : null}
    {status === 'loading' ? <main className={styles.page} aria-busy="true" aria-label="Loading public profile"><Skeleton width={130} height={12} /><Skeleton width="52%" height={62} radius={12} /><Skeleton width="100%" height={210} radius={24} /><div className={styles.statsGrid}>{Array.from({ length: 5 }, (_, index) => <Skeleton key={index} height={116} radius={18} />)}</div><Skeleton width="100%" height={190} radius={24} /></main> : null}
    {(status === 'missing' || status === 'error') ? <main className={styles.statusPage}><Card padding="lg" className={styles.statusCard}><span className={styles.statusIcon}><LockKeyhole size={28} aria-hidden="true" /></span><h1>{status === 'missing' ? 'Profile unavailable' : 'Could not load profile'}</h1><p>{status === 'missing' ? 'This profile is private or does not exist.' : 'Please try again in a moment.'}</p><Button variant="secondary" onClick={() => window.location.reload()}>Try again</Button></Card></main> : null}
  </AppShell>;
}

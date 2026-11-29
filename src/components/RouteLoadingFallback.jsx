import AppShell from './layout/AppShell';
import Skeleton from './ui/Skeleton';
import TuxLoader from './TuxLoader';
import styles from './RouteLoadingFallback.module.css';

/** Keep routed page loading inside the app's normal shell while lazy chunks load. */
export default function RouteLoadingFallback({ pathname = '/' }) {
  if (
    pathname.startsWith('/missions/') ||
    ['/login', '/register', '/reset-password', '/'].includes(pathname)
  ) {
    return <TuxLoader />;
  }

  return (
    <AppShell>
      <main className={styles.content} role="status" aria-label="Loading page" aria-busy="true">
        <Skeleton width={132} height={11} radius={999} />
        <Skeleton width="58%" height={34} radius={9} />
        <Skeleton width="76%" height={14} radius={7} />
        <div className={styles.cards} aria-hidden="true">
          {Array.from({ length: 3 }, (_, index) => (
            <section className={styles.card} key={index}>
              <Skeleton width="38%" height={13} radius={7} />
              <Skeleton width="64%" height={23} radius={8} />
              <Skeleton width="92%" height={11} radius={6} />
              <Skeleton width="78%" height={11} radius={6} />
            </section>
          ))}
        </div>
      </main>
    </AppShell>
  );
}

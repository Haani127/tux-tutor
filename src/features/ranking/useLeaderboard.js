import { useCallback, useEffect, useRef, useState } from 'react';
import { API_BASE } from '../../utils/api';
import { getStoredToken } from '../../utils/auth';

/**
 * Fetches the all-time ranking from the API. Kept free of React state so the
 * initial effect can load data without synchronously calling setState.
 */
async function requestLeaderboard(signal) {
  const token = getStoredToken();
  if (!token) {
    throw new Error('Please sign in again to view the leaderboard.');
  }

  const res = await fetch(`${API_BASE}/api/leaderboard`, {
    cache: 'no-store',
    headers: { Authorization: `Bearer ${token}` },
    signal,
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(
      body.error || `Server responded with ${res.status} ${res.statusText}`
    );
  }

  return res.json();
}

/**
 * useLeaderboard — loads the all-time ranking from GET /api/leaderboard.
 *
 * Sorting and rank assignment live on the server; this hook only transports
 * the rows and exposes loading / error / retry state for the page.
 */
export function useLeaderboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const requestSeq = useRef(0);

  /* Initial load — state settles in the promise callbacks, never synchronously. */
  useEffect(() => {
    const controller = new AbortController();
    const requestId = ++requestSeq.current;

    requestLeaderboard(controller.signal)
      .then((json) => {
        if (requestId !== requestSeq.current) return;
        setData(json);
        setError(null);
        setLoading(false);
      })
      .catch((err) => {
        if (controller.signal.aborted || requestId !== requestSeq.current) return;
        setData(null);
        setError(err?.message || 'Failed to load the leaderboard.');
        setLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, []);

  /* Retry — invoked from the error-state button, so setting loading is safe. */
  const refetch = useCallback(async () => {
    const requestId = ++requestSeq.current;
    setLoading(true);
    setError(null);

    try {
      const json = await requestLeaderboard();
      if (requestId !== requestSeq.current) return;
      setData(json);
    } catch (err) {
      if (requestId !== requestSeq.current) return;
      setData(null);
      setError(err?.message || 'Failed to load the leaderboard.');
    } finally {
      if (requestId === requestSeq.current) setLoading(false);
    }
  }, []);

  return {
    entries: data?.entries ?? [],
    currentUser: data?.currentUser ?? null,
    total: data?.total ?? 0,
    updatedAt: data?.updatedAt ?? null,
    loading,
    error,
    refetch,
  };
}

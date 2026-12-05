'use client';

// Small data hooks for the dashboard. Every call goes through `api`; after a change (new invites,
// revoke) a page calls `invalidate()` so every list on screen reloads.
import { startTransition, useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { FeedEvent, InviteRow } from '@/lib/types';

const CHANGED = 'inplu:data-changed';

export function invalidate() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(CHANGED));
}

function useLoader<T>(load: () => Promise<T>, initial: T) {
  const [data, setData] = useState<T>(initial);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [loadedAt, setLoadedAt] = useState(0);

  const reload = useCallback(() => {
    load()
      .then((value) =>
        startTransition(() => {
          setData(value);
          setError(false);
          setLoadedAt(Date.now());
        }),
      )
      .catch(() => startTransition(() => setError(true)))
      .finally(() => startTransition(() => setLoading(false)));
  }, [load]);

  useEffect(() => {
    reload();
    window.addEventListener(CHANGED, reload);
    return () => window.removeEventListener(CHANGED, reload);
  }, [reload]);

  // loadedAt: when the data arrived, for time-relative counts without reading the clock in render.
  return { data, loading, error, reload, loadedAt };
}

export function useInvites() {
  const { data, ...rest } = useLoader<InviteRow[]>(api.listInvites, []);
  return { invites: data, ...rest };
}

const loadRecentEvents = () => api.listEvents({ limit: 20 });
export function useRecentEvents() {
  const { data, ...rest } = useLoader<FeedEvent[]>(loadRecentEvents, []);
  return { events: data, ...rest };
}

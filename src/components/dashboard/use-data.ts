'use client';

// Small data hooks for the dashboard. Every call goes through `api`; after a change (new invites,
// revoke) a page calls `invalidate()` so every list on screen reloads.
import { startTransition, useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { Campaign, CampaignDimension, FeedEvent, InviteRow, LibraryDimension, User } from '@/lib/types';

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
  // setData: put in what the API just answered to a change, so the page shows it without waiting for the reload.
  return { data, setData, loading, error, reload, loadedAt };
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

export function useCampaigns() {
  const { data, ...rest } = useLoader<Campaign[]>(api.listCampaigns, []);
  return { campaigns: data, ...rest };
}

// One campaign; null while loading or when the id is unknown (check `loading`).
export function useCampaign(id: string) {
  const load = useCallback(() => api.getCampaign(id), [id]);
  const { data, ...rest } = useLoader<Campaign | null>(load, null);
  return { campaign: data, ...rest };
}

// The signed-in account; null while loading or when it couldn't be loaded.
export function useMe() {
  const { data, ...rest } = useLoader<User | null>(api.getMe, null);
  return { me: data, ...rest };
}

// A campaign's rubric (GET /admin/campaigns/:id/dimensions), in order.
export function useDimensions(campaignId: string) {
  const load = useCallback(() => api.listDimensions(campaignId), [campaignId]);
  const { data, setData, ...rest } = useLoader<CampaignDimension[]>(load, []);
  return { dimensions: data, setDimensions: setData, ...rest };
}

// The account's rubric library (GET /admin/rubric): built-ins first, then the account's own.
export function useLibrary() {
  const { data, setData, ...rest } = useLoader<LibraryDimension[]>(api.listLibrary, []);
  return { library: data, setLibrary: setData, ...rest };
}

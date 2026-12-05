'use client';

import { Activity, RotateCw } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { api } from '@/lib/api';
import type { FeedEvent } from '@/lib/types';
import { describeEvent, formatDateTime, timeAgo } from '@/lib/wording';
import { FadeIn } from './motion';
import { EmptyState, PageHeader } from './page-header';
import { initials } from './status';

const PAGE = 25;
const REFRESH_MS = 15_000;

function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: d.getFullYear() !== today.getFullYear() ? 'numeric' : undefined,
  });
}

export function ActivityFeed() {
  const [events, setEvents] = useState<FeedEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [older, setOlder] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [problemsOnly, setProblemsOnly] = useState(false);
  const [checkedAt, setCheckedAt] = useState<number | null>(null);
  const [, setNow] = useState(0);
  const seen = useRef(new Set<string>());
  const [fresh, setFresh] = useState<ReadonlySet<string>>(new Set());

  const merge = useCallback((incoming: FeedEvent[], where: 'top' | 'bottom') => {
    const added = incoming.filter((e) => !seen.current.has(e.id));
    added.forEach((e) => seen.current.add(e.id));
    if (added.length === 0) return;
    if (where === 'top') setFresh((prev) => new Set([...prev, ...added.map((e) => e.id)]));
    setEvents((prev) => {
      const all = where === 'top' ? [...added, ...prev] : [...prev, ...added];
      return all.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
    });
  }, []);

  // First page.
  useEffect(() => {
    let live = true;
    api
      .listEvents({ limit: PAGE })
      .then((page) => {
        if (!live) return;
        page.forEach((e) => seen.current.add(e.id));
        setEvents(page);
        setHasMore(page.length === PAGE);
        setCheckedAt(Date.now());
      })
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, []);

  // Refresh every 15 s; new events slide in at the top.
  useEffect(() => {
    const id = setInterval(() => {
      api
        .listEvents({ limit: PAGE })
        .then((page) => {
          merge(page, 'top');
          setCheckedAt(Date.now());
        })
        .catch(() => {});
    }, REFRESH_MS);
    return () => clearInterval(id);
  }, [merge]);

  // Keep the "x min ago" labels current.
  useEffect(() => {
    const id = setInterval(() => setNow((n) => n + 1), 30_000);
    return () => clearInterval(id);
  }, []);

  async function loadOlder() {
    const last = events[events.length - 1];
    if (!last) return;
    setOlder(true);
    try {
      const page = await api.listEvents({ limit: PAGE, beforeId: last.id });
      merge(page, 'bottom');
      setHasMore(page.length === PAGE);
    } finally {
      setOlder(false);
    }
  }

  const shown = problemsOnly ? events.filter((e) => describeEvent(e).problem) : events;

  const groups = useMemo(() => {
    const out: { label: string; items: FeedEvent[] }[] = [];
    for (const e of shown) {
      const label = dayLabel(e.at);
      const g = out[out.length - 1];
      if (g?.label === label) g.items.push(e);
      else out.push({ label, items: [e] });
    }
    return out;
  }, [shown]);

  return (
    <FadeIn className="space-y-6">
      <PageHeader
        title="Activity"
        description="Everything candidates and reports do, newest first. Only events and counts appear here, never what candidates typed."
        actions={
          <div className="flex items-center gap-2">
            <Switch id="problems-only" checked={problemsOnly} onCheckedChange={setProblemsOnly} />
            <Label htmlFor="problems-only" className="text-sm font-normal">
              Only problems
            </Label>
          </div>
        }
      />

      <div className="flex items-center gap-2 text-xs text-muted-foreground" aria-live="polite">
        <span className="relative flex size-2" aria-hidden>
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-50" />
          <span className="relative inline-flex size-2 rounded-full bg-success" />
        </span>
        Live. Checks for new activity every 15 seconds{checkedAt ? `, last checked ${timeAgo(new Date(checkedAt).toISOString())}` : ''}.
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="size-8 rounded-full" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-3.5 w-52" />
                <Skeleton className="h-3 w-32" />
              </div>
            </div>
          ))}
        </div>
      ) : shown.length === 0 ? (
        <div className="rounded-xl border bg-card">
          <EmptyState icon={<Activity />} title={problemsOnly ? 'No problems in this period' : 'No activity yet'}>
            {problemsOnly ? 'Refused uploads and failed reports show up here.' : 'Invites, uploads and reports show up here as they happen.'}
          </EmptyState>
        </div>
      ) : (
        <div className="space-y-6">
          {groups.map((g) => (
            <section key={g.label} aria-labelledby={`day-${g.label}`}>
              <h2 id={`day-${g.label}`} className="sticky top-14 z-10 -mx-1 mb-1 bg-background/90 px-1 py-1.5 text-xs font-medium text-muted-foreground backdrop-blur">
                {g.label}
              </h2>
              <ol className="relative ml-4 border-l">
                <AnimatePresence initial={false}>
                  {g.items.map((e) => (
                    <FeedItem key={e.id} event={e} isNew={fresh.has(e.id)} />
                  ))}
                </AnimatePresence>
              </ol>
            </section>
          ))}
          {hasMore && !problemsOnly && (
            <div className="flex justify-center">
              <Button variant="outline" size="sm" onClick={loadOlder} disabled={older}>
                {older && <RotateCw className="animate-spin" />}
                {older ? 'Loading' : 'Load older'}
              </Button>
            </div>
          )}
          {!hasMore && <p className="text-center text-xs text-muted-foreground">That&rsquo;s everything.</p>}
        </div>
      )}
    </FadeIn>
  );
}

function FeedItem({ event: e, isNew }: { event: FeedEvent; isNew: boolean }) {
  const words = describeEvent(e);
  const name = e.invite.candidateEmail.split('@')[0];
  return (
    <motion.li
      layout="position"
      initial={isNew ? { opacity: 0, height: 0, y: -8 } : false}
      animate={{ opacity: 1, height: 'auto', y: 0 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      className="relative"
    >
      <Link
        href={`/dashboard/candidates/${e.invite.id}`}
        className={cn('group -ml-4 flex items-start gap-3 rounded-lg py-2.5 pr-2 transition-colors hover:bg-muted/40', isNew && 'animate-in fade-in')}
      >
        <span
          className={cn(
            'grid size-8 shrink-0 place-items-center rounded-full border bg-background text-[11px] font-medium text-muted-foreground',
            words.problem && 'border-danger/40 text-danger',
          )}
          aria-hidden
        >
          {initials(name)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-baseline gap-x-2">
            <span className="truncate text-sm font-medium group-hover:underline">{e.invite.candidateEmail}</span>
            <span className="truncate text-xs text-muted-foreground">{e.invite.role}</span>
          </span>
          <span className={cn('block text-sm', words.problem ? 'text-danger' : 'text-foreground/85')}>
            {words.problem && <span className="sr-only">Problem: </span>}
            {words.text}
          </span>
          {words.meta && <span className="block text-xs text-muted-foreground">{words.meta}</span>}
        </span>
        <time dateTime={e.at} title={formatDateTime(e.at)} className="shrink-0 pt-0.5 text-xs text-muted-foreground tabular-nums">
          {timeAgo(e.at)}
        </time>
      </Link>
    </motion.li>
  );
}

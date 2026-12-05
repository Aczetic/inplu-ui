'use client';

import { Bell, ChevronRight, Search, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Suspense, useEffect, useId, useMemo, useRef, useState } from 'react';
import { cn } from 'cn';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { api } from '@/lib/api';
import { inviteStage } from '@/lib/stage';
import { describeEvent, timeAgo } from '@/lib/wording';
import { activeNav } from './nav';
import { displayName, StageBadge } from './status';
import { useInvites, useRecentEvents } from './use-data';

/* ---------- Breadcrumb ---------- */

function CandidateCrumb({ id }: { id: string }) {
  const [name, setName] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    api.getInvite(id).then((inv) => live && setName(inv ? displayName(inv) : 'Candidate'));
    return () => {
      live = false;
    };
  }, [id]);
  return <span className="truncate font-medium">{name ?? 'Candidate'}</span>;
}

function CampaignCrumb({ id }: { id: string }) {
  const [name, setName] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    api
      .getCampaign(id)
      .then((c) => live && setName(c?.name ?? 'Campaign'))
      .catch(() => live && setName('Campaign'));
    return () => {
      live = false;
    };
  }, [id]);
  return <span className="truncate font-medium">{name ?? 'Campaign'}</span>;
}

function Crumbs() {
  const pathname = usePathname();
  const nav = activeNav(pathname);
  const candidate = pathname.match(/^\/dashboard\/candidates\/([^/]+)/);
  const campaign = pathname.match(/^\/dashboard\/campaigns\/([^/]+)/);
  if ((candidate || campaign) && nav) {
    let current = <span className="truncate font-medium">New campaign</span>;
    if (candidate) current = <CandidateCrumb id={decodeURIComponent(candidate[1])} />;
    else if (campaign && campaign[1] !== 'new') current = <CampaignCrumb id={decodeURIComponent(campaign[1])} />;
    return (
      <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
        <Link href={nav.href} className="hidden text-muted-foreground hover:text-foreground sm:inline">
          {nav.label}
        </Link>
        <ChevronRight className="hidden size-3.5 shrink-0 text-muted-foreground sm:block" aria-hidden />
        {current}
      </nav>
    );
  }
  return <span className="truncate text-sm font-medium">{nav?.label ?? 'Dashboard'}</span>;
}

/* ---------- Search ---------- */

function CandidateSearch({ className, autoFocus, onDone }: { className?: string; autoFocus?: boolean; onDone?: () => void }) {
  const router = useRouter();
  const { invites } = useInvites();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  const matches = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return [];
    return invites
      .filter((i) => [i.candidateName, i.candidateEmail, i.role].some((f) => f?.toLowerCase().includes(needle)))
      .slice(0, 6);
  }, [q, invites]);

  // "/" focuses the search from anywhere, unless typing in a field.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement;
      if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName) && !t.isContentEditable) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  function finish(href: string) {
    setOpen(false);
    setQ('');
    setCursor(-1);
    inputRef.current?.blur();
    onDone?.();
    router.push(href);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setCursor((c) => Math.min(c + 1, matches.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setCursor((c) => Math.max(c - 1, -1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (cursor >= 0 && matches[cursor]) finish(`/dashboard/candidates/${matches[cursor].id}`);
      else if (q.trim()) finish(`/dashboard/candidates?q=${encodeURIComponent(q.trim())}`);
    } else if (e.key === 'Escape') {
      setOpen(false);
      onDone?.();
    }
  }

  const showList = open && q.trim().length > 0;

  return (
    <div className={cn('relative', className)}>
      <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <Input
        ref={inputRef}
        type="search"
        value={q}
        autoFocus={autoFocus}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
          setCursor(-1);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={onKeyDown}
        placeholder="Search candidates"
        aria-label="Search candidates"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-activedescendant={cursor >= 0 ? `${listId}-${cursor}` : undefined}
        className="h-8 w-full pr-8 pl-8 text-sm"
      />
      <kbd className="pointer-events-none absolute top-1/2 right-2 hidden -translate-y-1/2 rounded border bg-muted px-1.5 font-mono text-[10px] text-muted-foreground md:block">/</kbd>
      {showList && (
        <div id={listId} role="listbox" className="absolute top-full right-0 left-0 z-50 mt-1 overflow-hidden rounded-lg border bg-popover text-popover-foreground shadow-lg">
          {matches.length === 0 ? (
            <p className="px-3 py-3 text-sm text-muted-foreground">No candidate matches &ldquo;{q.trim()}&rdquo;.</p>
          ) : (
            <ul className="py-1">
              {matches.map((inv, i) => (
                <li key={inv.id} id={`${listId}-${i}`} role="option" aria-selected={i === cursor}>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => finish(`/dashboard/candidates/${inv.id}`)}
                    onMouseEnter={() => setCursor(i)}
                    className={cn('flex w-full items-center gap-3 px-3 py-2 text-left text-sm', i === cursor && 'bg-muted')}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{displayName(inv)}</span>
                      <span className="block truncate text-xs text-muted-foreground">{inv.role}</span>
                    </span>
                    <StageBadge stage={inviteStage(inv)} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => finish(`/dashboard/candidates?q=${encodeURIComponent(q.trim())}`)}
            className="flex w-full items-center gap-2 border-t px-3 py-2 text-left text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <Search className="size-3" aria-hidden />
            Show all results in Candidates
          </button>
        </div>
      )}
    </div>
  );
}

/* ---------- Notifications ---------- */

const SEEN_KEY = 'inplu:notifications-seen';

function Notifications() {
  const { events } = useRecentEvents();
  // Events arrive after mount, so reading storage here can't cause a hydration mismatch.
  const [seen, setSeen] = useState<number>(() => {
    try {
      return typeof window === 'undefined' ? 0 : Number(localStorage.getItem(SEEN_KEY)) || 0;
    } catch {
      return 0; // storage unavailable: show everything as new
    }
  });

  const recent = events.slice(0, 8);
  const unread = recent.filter((e) => Date.parse(e.at) > seen).length;

  function markSeen(open: boolean) {
    if (!open || recent.length === 0) return;
    const latest = Date.parse(recent[0].at);
    setSeen(latest);
    try {
      localStorage.setItem(SEEN_KEY, String(latest));
    } catch {
      /* ignore */
    }
  }

  return (
    <DropdownMenu onOpenChange={markSeen}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={unread ? `Notifications, ${unread} new` : 'Notifications'}>
          <Bell className="size-4" />
          {unread > 0 && <span className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-info ring-2 ring-background" aria-hidden />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 max-w-[calc(100vw-2rem)]">
        <DropdownMenuLabel className="flex items-center justify-between">
          <span>Recent activity</span>
          {unread > 0 && <span className="text-xs font-normal text-muted-foreground tabular-nums">{unread} new</span>}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {recent.length === 0 && <p className="px-2 py-4 text-center text-sm text-muted-foreground">Nothing yet.</p>}
        {recent.map((e) => {
          const words = describeEvent(e);
          return (
            <DropdownMenuItem key={e.id} asChild className="items-start">
              <Link href={`/dashboard/candidates/${e.invite.id}`}>
                <span className={cn('mt-1.5 size-1.5 shrink-0 rounded-full', words.problem ? 'bg-danger' : Date.parse(e.at) > seen ? 'bg-info' : 'bg-transparent')} aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs text-muted-foreground">{e.invite.candidateEmail}</span>
                  <span className={cn('block text-sm', words.problem && 'text-danger')}>{words.text}</span>
                </span>
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{timeAgo(e.at)}</span>
              </Link>
            </DropdownMenuItem>
          );
        })}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/dashboard/activity" className="justify-center text-sm">
            Open the activity feed
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/* ---------- Top bar ---------- */

export function Topbar() {
  const [mobileSearch, setMobileSearch] = useState(false);
  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-background/85 px-3 backdrop-blur supports-[backdrop-filter]:bg-background/70 sm:px-4">
      {mobileSearch ? (
        <div className="flex flex-1 items-center gap-2 sm:hidden">
          <CandidateSearch className="flex-1" autoFocus onDone={() => setMobileSearch(false)} />
          <Button variant="ghost" size="icon" aria-label="Close search" onClick={() => setMobileSearch(false)}>
            <X className="size-4" />
          </Button>
        </div>
      ) : null}
      <div className={cn('flex min-w-0 flex-1 items-center gap-2', mobileSearch && 'hidden sm:flex')}>
        <SidebarTrigger className="-ml-1" />
        <Separator orientation="vertical" className="mr-1 data-[orientation=vertical]:h-4" />
        <Suspense fallback={<span className="text-sm font-medium">Dashboard</span>}>
          <Crumbs />
        </Suspense>
        <div className="ml-auto flex items-center gap-1">
          <CandidateSearch className="mr-1 hidden w-56 sm:block lg:w-72" />
          <Button variant="ghost" size="icon" className="sm:hidden" aria-label="Search candidates" onClick={() => setMobileSearch(true)}>
            <Search className="size-4" />
          </Button>
          <Notifications />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

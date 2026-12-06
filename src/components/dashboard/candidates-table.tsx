'use client';

import { ArrowDownWideNarrow, Search, UserPlus, Users, X } from 'lucide-react';
import { motion } from 'motion/react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { inviteStage, plural, STAGE_FILTERS, type Stage, type StageKey } from '@/lib/stage';
import type { InviteRow } from '@/lib/types';
import { timeAgo } from '@/lib/wording';
import { FadeIn, staggerChild, staggerParent } from './motion';
import { EmptyState, PageHeader } from './page-header';
import { DecisionBadge, displayName, HygieneBadge, IsolationBadge, Score, StageBadge, StageProgress } from './status';
import { useCampaigns, useInvites } from './use-data';

type Sort = 'activity' | 'score';
type Row = { inv: InviteRow; stage: Stage; name: string };

const lastTouched = (inv: InviteRow) => Date.parse(inv.lastActivityAt ?? inv.createdAt);

export function CandidatesTable() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { invites, loading } = useInvites();
  const { campaigns } = useCampaigns(); // empty with live data, which has no campaigns yet: the filter hides

  const urlQ = params.get('q') ?? '';
  const urlStage = (params.get('stage') ?? 'all') as StageKey | 'all';
  const urlSort: Sort = params.get('sort') === 'score' ? 'score' : 'activity';
  const urlCampaign = params.get('campaign') ?? 'all';
  // An unknown id (or live data, which has no campaigns yet) means no campaign filter, not an empty list.
  const campaignFilter = campaigns.some((c) => c.id === urlCampaign) ? urlCampaign : 'all';
  const campaignName = campaigns.find((c) => c.id === campaignFilter)?.name ?? 'All campaigns';

  const [q, setQ] = useState(urlQ);
  // Keep the box in step when the top-bar search changes ?q=.
  const [lastUrlQ, setLastUrlQ] = useState(urlQ);
  if (urlQ !== lastUrlQ) {
    setLastUrlQ(urlQ);
    setQ(urlQ);
  }

  function setParam(key: string, value: string | null) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  // Debounce typing into the URL.
  useEffect(() => {
    if (q === urlQ) return;
    const t = setTimeout(() => setParam('q', q.trim() || null), 200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const rows: Row[] = useMemo(() => invites.map((inv) => ({ inv, stage: inviteStage(inv), name: displayName(inv) })), [invites]);

  const counts = useMemo(() => {
    const c: Partial<Record<StageKey, number>> = {};
    for (const r of rows) c[r.stage.key] = (c[r.stage.key] ?? 0) + 1;
    return c;
  }, [rows]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = rows.filter(
      (r) =>
        (urlStage === 'all' || r.stage.key === urlStage) &&
        (campaignFilter === 'all' || r.inv.campaignId === campaignFilter) &&
        (!needle || [r.inv.candidateName, r.inv.candidateEmail, r.inv.role].some((f) => f?.toLowerCase().includes(needle))),
    );
    return list.sort((a, b) => {
      if (urlSort === 'score') {
        const sa = a.inv.report?.overall ?? -1;
        const sb = b.inv.report?.overall ?? -1;
        if (sb !== sa) return sb - sa;
      }
      return lastTouched(b.inv) - lastTouched(a.inv);
    });
  }, [rows, q, urlStage, urlSort, campaignFilter]);

  const filtered = q.trim() !== '' || urlStage !== 'all' || campaignFilter !== 'all';
  const open = (id: string) => router.push(`/dashboard/candidates/${id}`);

  return (
    <FadeIn className="space-y-5">
      <PageHeader
        title="Candidates"
        description={loading ? 'Loading candidates' : `${plural(invites.length, 'candidate')} invited. Open one to see the timeline and report.`}
        actions={
          <Button asChild size="sm">
            <Link href="/dashboard/invites">
              <UserPlus />
              Invite candidates
            </Link>
          </Button>
        }
      />

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, email or role" aria-label="Search candidates" className="h-8 pl-8" />
        </div>
        <div className="flex flex-wrap gap-2">
          {campaigns.length > 0 && (
            <Select value={campaignFilter} onValueChange={(v) => setParam('campaign', v === 'all' ? null : v)}>
              <SelectTrigger size="sm" className="w-full min-w-0 sm:w-60" aria-label="Filter by campaign">
                {/* Long names end in an ellipsis instead of being cut mid-word. */}
                <SelectValue className="min-w-0">
                  <span className="truncate">{campaignName}</span>
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All campaigns</SelectItem>
                {campaigns.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Select value={urlStage} onValueChange={(v) => setParam('stage', v === 'all' ? null : v)}>
            <SelectTrigger size="sm" className="min-w-0 flex-1 sm:w-48 sm:flex-none" aria-label="Filter by stage">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All stages</SelectItem>
              {STAGE_FILTERS.map((f) => (
                <SelectItem key={f.key} value={f.key}>
                  <span className="flex w-full items-center justify-between gap-3">
                    {f.label}
                    <span className="text-xs text-muted-foreground tabular-nums">{counts[f.key] ?? 0}</span>
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={urlSort} onValueChange={(v) => setParam('sort', v === 'score' ? 'score' : null)}>
            <SelectTrigger size="sm" className="min-w-0 flex-1 sm:w-44 sm:flex-none" aria-label="Sort by">
              <ArrowDownWideNarrow className="size-3.5 text-muted-foreground" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="activity">Last activity</SelectItem>
              <SelectItem value="score">Overall score</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {filtered && (
          <Button
            variant="ghost"
            size="sm"
            className="self-start sm:self-auto"
            onClick={() => {
              setQ('');
              router.replace(pathname, { scroll: false });
            }}
          >
            <X />
            Clear
          </Button>
        )}
      </div>

      {!loading && (
        <p className="text-xs text-muted-foreground tabular-nums" aria-live="polite">
          {filtered ? `${shown.length} of ${plural(rows.length, 'candidate')}` : plural(rows.length, 'candidate')}
        </p>
      )}

      {/* Desktop and tablet: a table */}
      <div className="hidden overflow-hidden rounded-xl border bg-card md:block">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-4">Candidate</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Stage</TableHead>
              <TableHead className="text-right">Score</TableHead>
              <TableHead>Secrets</TableHead>
              <TableHead>Project</TableHead>
              <TableHead className="pr-4 text-right">Last activity</TableHead>
            </TableRow>
          </TableHeader>
          {loading ? (
            <TableBody>
              {Array.from({ length: 6 }, (_, i) => (
                <TableRow key={i}>
                  <TableCell className="pl-4">
                    <Skeleton className="h-3.5 w-32" />
                    <Skeleton className="mt-1.5 h-3 w-44" />
                  </TableCell>
                  <TableCell><Skeleton className="h-3.5 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-24 rounded-full" /></TableCell>
                  <TableCell><Skeleton className="ml-auto h-3.5 w-8" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-20 rounded-full" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-20 rounded-full" /></TableCell>
                  <TableCell className="pr-4"><Skeleton className="ml-auto h-3.5 w-16" /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          ) : (
            <motion.tbody key={`${urlStage}|${urlSort}|${campaignFilter}`} data-slot="table-body" className="[&_tr:last-child]:border-0" variants={staggerParent} initial="hidden" animate="show">
              {shown.map(({ inv, stage, name }) => (
                <motion.tr
                  key={inv.id}
                  variants={staggerChild}
                  onClick={() => open(inv.id)}
                  className="cursor-pointer border-b transition-colors hover:bg-muted/50"
                >
                  <TableCell className="max-w-64 pl-4">
                    <Link href={`/dashboard/candidates/${inv.id}`} className="block truncate font-medium outline-none hover:underline focus-visible:underline" onClick={(e) => e.stopPropagation()}>
                      {name}
                    </Link>
                    <span className="block truncate text-xs text-muted-foreground">{inv.candidateEmail}</span>
                  </TableCell>
                  <TableCell className="max-w-44 truncate text-muted-foreground">{inv.role}</TableCell>
                  <TableCell>
                    <div className="flex flex-col items-start gap-1.5">
                      <span className="flex flex-wrap items-center gap-1">
                        <StageBadge stage={stage} />
                        {inv.decision && <DecisionBadge decision={inv.decision} decidedAt={inv.decidedAt} />}
                      </span>
                      <StageProgress stage={stage} />
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <Score value={inv.report?.status === 'done' ? inv.report.overall : null} />
                  </TableCell>
                  <TableCell>
                    <HygieneBadge value={inv.report?.status === 'done' ? inv.report.secretHygiene : undefined} />
                  </TableCell>
                  <TableCell>
                    <IsolationBadge value={inv.report?.status === 'done' ? inv.report.isolation : undefined} />
                  </TableCell>
                  <TableCell className="pr-4 text-right text-xs text-muted-foreground tabular-nums">
                    <time dateTime={inv.lastActivityAt ?? inv.createdAt}>{timeAgo(inv.lastActivityAt ?? inv.createdAt)}</time>
                  </TableCell>
                </motion.tr>
              ))}
            </motion.tbody>
          )}
        </Table>
        {!loading && shown.length === 0 && <Empty filtered={filtered} />}
      </div>

      {/* Phones: stacked cards */}
      <div className="md:hidden">
        {loading ? (
          <div className="space-y-2">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-28 rounded-xl" />
            ))}
          </div>
        ) : shown.length === 0 ? (
          <div className="rounded-xl border bg-card">
            <Empty filtered={filtered} />
          </div>
        ) : (
          <motion.ul key={`${urlStage}|${urlSort}|${campaignFilter}`} className="space-y-2" variants={staggerParent} initial="hidden" animate="show">
            {shown.map(({ inv, stage, name }) => (
              <motion.li key={inv.id} variants={staggerChild}>
                <Link href={`/dashboard/candidates/${inv.id}`} className="block rounded-xl border bg-card p-4 transition-colors active:bg-muted/50">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{name}</p>
                      <p className="truncate text-xs text-muted-foreground">{inv.candidateEmail}</p>
                      <p className="truncate text-xs text-muted-foreground">{inv.role}</p>
                    </div>
                    {inv.report?.status === 'done' && <Score value={inv.report.overall} className="shrink-0 text-base" />}
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    <StageBadge stage={stage} />
                    {inv.decision && <DecisionBadge decision={inv.decision} decidedAt={inv.decidedAt} />}
                    {inv.report?.status === 'done' && (
                      <>
                        <HygieneBadge value={inv.report.secretHygiene} />
                        <IsolationBadge value={inv.report.isolation} />
                      </>
                    )}
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <StageProgress stage={stage} className="w-28" />
                    <span className="text-xs text-muted-foreground tabular-nums">{timeAgo(inv.lastActivityAt ?? inv.createdAt)}</span>
                  </div>
                </Link>
              </motion.li>
            ))}
          </motion.ul>
        )}
      </div>
    </FadeIn>
  );
}

function Empty({ filtered }: { filtered: boolean }) {
  return filtered ? (
    <EmptyState icon={<Search />} title="No candidates match">
      Try a different name or role, or clear the filters.
    </EmptyState>
  ) : (
    <EmptyState icon={<Users />} title="No candidates yet">
      <p>Invited candidates appear here, with their stage and, once ready, their report.</p>
      <Button asChild size="sm" className="mt-4">
        <Link href="/dashboard/invites">Invite candidates</Link>
      </Button>
    </EmptyState>
  );
}

export function CandidatesTableFallback() {
  return (
    <div className="space-y-5">
      <Skeleton className="h-7 w-40" />
      <Skeleton className="h-8 w-full max-w-md" />
      <Skeleton className="h-80 rounded-xl" />
    </div>
  );
}

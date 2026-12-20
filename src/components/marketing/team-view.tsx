'use client';

// "Your team's view" on the landing page: a dashboard window with three tabs that move on by themselves
// (paused while hovered or off screen; click to pick one). Each tab plays a short scene:
// - Pipeline: a candidate's stage fills to "Report ready", their score comes in, then they're moved forward.
// - Invites: a CSV is dropped in, its rows appear in the preview, and the invites are sent.
// - Activity: events arrive at the top, each with who did it and when.
// Names and numbers are made up.
import { AnimatePresence, motion, useInView } from 'motion/react';
import { Check, FileSpreadsheet } from 'lucide-react';
import { useRef, useState } from 'react';
import { appear, useAutoAdvance, usePhase, useReduceMotion } from '@/components/marketing/scene-kit';
import { StatusBadge } from '@/components/marketing/status-badge';
import { scoreColor } from '@/lib/score-color';
import { cn } from '@/lib/utils';

const TAB_MS = 6500;
const TABS = [
  { label: 'Pipeline', Scene: PipelineScene },
  { label: 'Invites', Scene: InvitesScene },
  { label: 'Activity', Scene: ActivityScene },
];

export function TeamView() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.4 });
  const reduce = useReduceMotion();
  const [hovered, setHovered] = useState(false);
  const running = inView && !hovered && !reduce;
  const [index, setIndex] = useAutoAdvance(TABS.length, TAB_MS, running);
  // Bumped each time the window scrolls into view, so the scene replays instead of having finished unseen.
  const [replay, setReplay] = useState(0);
  const { Scene } = TABS[index];

  return (
    <motion.div
      ref={ref}
      onViewportEnter={() => setReplay((n) => n + 1)}
      viewport={{ amount: 0.4 }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="overflow-hidden rounded-2xl border bg-background shadow-[0_24px_48px_-28px_rgb(0_0_0/0.3)]"
    >
      <div className="flex h-9 items-center border-b px-4 text-xs text-muted-foreground">inplu.site · Acme hiring</div>
      <div role="tablist" aria-label="Example dashboard" className="flex gap-1 border-b px-2 sm:px-4">
        {TABS.map((tab, i) => {
          const active = i === index;
          return (
            <button
              key={tab.label}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setIndex(i)}
              className={cn(
                'relative px-3 py-2.5 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
                active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {tab.label}
              {active && <span aria-hidden className="absolute inset-x-3 bottom-0 h-0.5 bg-border" />}
              {/* Fills over the tab's time, then the next tab takes over. Full at once when it isn't moving on. */}
              {active && (
                <motion.span
                  key={`${index}-${replay}-${running}`}
                  aria-hidden
                  className="absolute inset-x-3 bottom-0 h-0.5 origin-left bg-foreground"
                  initial={{ scaleX: running ? 0 : 1 }}
                  animate={{ scaleX: 1 }}
                  transition={running ? { duration: TAB_MS / 1000, ease: 'linear' } : { duration: 0 }}
                />
              )}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" aria-label={TABS[index].label} className="relative h-[340px] sm:h-[332px]">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`${index}-${replay}`}
            className="absolute inset-0 p-4 sm:p-5"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            <Scene />
          </motion.div>
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

// ---- Pipeline ----

const STAGES = ['Invited', 'Opened plugin', 'Accepted terms', 'Shared sessions', 'Submitted', 'Report ready'];

type Row = { name: string; role: string; stage: number; score?: number; forward?: boolean };

const ROWS: Row[] = [
  { name: 'Alex Morgan', role: 'Backend Engineer', stage: 4 },
  { name: 'Priya Nair', role: 'Product Manager', stage: 6, score: 3.8 },
  { name: 'Jordan Reyes', role: 'Data Analyst', stage: 6, score: 4.5, forward: true },
  { name: 'Sam Lee', role: 'Product Designer', stage: 3 },
  { name: 'Maya Chen', role: 'Financial Analyst', stage: 1 },
];

function PipelineScene() {
  // Alex submits → report ready → score shows → moved forward
  const phase = usePhase([700, 1400, 2100, 3000]);
  const rows = ROWS.map((r, i) =>
    i === 0 ? { ...r, stage: phase >= 2 ? 6 : phase >= 1 ? 5 : 4, score: phase >= 3 ? 4.2 : undefined, forward: phase >= 4 } : r,
  );
  return (
    <div>
      <div className="grid grid-cols-[minmax(0,1fr)_7rem_2.5rem] gap-3 px-3 pb-2 text-xs text-muted-foreground sm:grid-cols-[minmax(0,1fr)_minmax(9rem,16rem)_3rem_8.5rem]">
        <span>Candidate</span>
        <span>Stage</span>
        <span className="text-right">Score</span>
        <span className="hidden sm:block">Decision</span>
      </div>
      <ul className="divide-y rounded-lg border">
        {rows.map((r, i) => (
          <li
            key={r.name}
            className={cn(
              'grid grid-cols-[minmax(0,1fr)_7rem_2.5rem] items-center gap-x-3 gap-y-2 px-3 py-2 transition-colors sm:py-2.5 duration-500 sm:grid-cols-[minmax(0,1fr)_minmax(9rem,16rem)_3rem_8.5rem]',
              i === 0 && phase >= 1 && phase < 4 && 'bg-muted/50',
            )}
          >
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium">{r.name}</span>
              <span className="hidden truncate text-xs text-muted-foreground sm:block">{r.role}</span>
            </span>
            <span className="min-w-0">
              <span className="block truncate text-xs">{STAGES[r.stage - 1]}</span>
              <span aria-hidden className="mt-1 flex gap-0.5">
                {STAGES.map((s, n) => (
                  <span key={s} className={cn('h-1 flex-1 rounded-full transition-colors duration-500', n < r.stage ? 'bg-success' : 'bg-muted')} />
                ))}
              </span>
            </span>
            <span className="text-right text-sm font-medium tabular-nums">
              <AnimatePresence initial={false}>
                {r.score != null ? (
                  <motion.span key="s" {...appear} style={{ color: scoreColor(r.score) }}>
                    {r.score.toFixed(1)}
                  </motion.span>
                ) : (
                  <span className="text-muted-foreground">–</span>
                )}
              </AnimatePresence>
            </span>
            <span className={cn('col-span-3 sm:col-span-1', !r.forward && 'max-sm:hidden')}>
              {r.forward && (
                <motion.span initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 20 }} className="inline-block">
                  <StatusBadge tone="success">Moving forward</StatusBadge>
                </motion.span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---- Invites ----

const PEOPLE = [
  ['Ravi Shah', 'ravi@example.com'],
  ['Emma Brooks', 'emma.b@example.com'],
  ['Kenji Ito', 'kenji@example.com'],
  ['Lucía Gómez', 'lucia.g@example.com'],
];

function InvitesScene() {
  // file dropped → rows one by one → send pressed → sent
  const phase = usePhase([500, 1100, 1400, 1700, 2000, 2800, 3100]);
  const shown = Math.max(0, Math.min(PEOPLE.length, phase - 1));
  return (
    <div className="grid h-full gap-3 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)] sm:gap-4">
      <div className="flex flex-col">
        <p className="text-xs text-muted-foreground">Paste addresses or drop a CSV</p>
        <div className="mt-2 grid flex-1 place-items-center rounded-lg border border-dashed p-4 max-sm:min-h-[88px]">
          <AnimatePresence>
            {phase >= 1 ? (
              <motion.span
                key="file"
                className="flex items-center gap-2 rounded-md border bg-card px-3 py-2 text-sm shadow-sm"
                initial={{ opacity: 0, y: -28, scale: 1.05 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ type: 'spring', stiffness: 300, damping: 22 }}
              >
                <FileSpreadsheet aria-hidden className="size-4" strokeWidth={1.6} />
                candidates.csv
              </motion.span>
            ) : (
              <span className="text-xs text-muted-foreground">Drop a file here</span>
            )}
          </AnimatePresence>
        </div>
      </div>
      <div className="flex min-h-0 flex-col">
        <p className="text-xs text-muted-foreground">Preview · Backend Engineer</p>
        <ul className="mt-2 space-y-1.5">
          {PEOPLE.slice(0, shown).map(([name, email]) => (
            <motion.li key={email} {...appear} className="flex items-baseline justify-between gap-3 rounded-md border px-3 py-1.5 sm:py-2">
              <span className="truncate text-sm">{name}</span>
              <span className="truncate text-xs text-muted-foreground">{email}</span>
            </motion.li>
          ))}
        </ul>
        <div className="mt-auto flex items-center justify-between gap-3 pt-3">
          <span className="min-w-0 text-xs">
            {phase >= 7 && (
              <motion.span {...appear} className="flex items-center gap-2">
                <Check aria-hidden className="size-3.5 shrink-0 text-success" />4 invites sent
              </motion.span>
            )}
          </span>
          <motion.span
            className={cn('inline-flex h-8 shrink-0 items-center rounded-md px-3 text-xs font-medium transition-colors', shown ? 'bg-foreground text-background' : 'bg-muted text-muted-foreground')}
            animate={phase === 6 ? { scale: [1, 0.94, 1] } : {}}
            transition={{ duration: 0.25 }}
          >
            Send {shown || ''} invites
          </motion.span>
        </div>
      </div>
    </div>
  );
}

// ---- Activity ----

const EVENTS = [
  { who: 'MC', text: 'Maya Chen applied through the careers-page link', when: '9:02' },
  { who: 'PN', text: 'Priya added Sam to the panel as Editor', when: '9:15' },
  { who: 'AM', text: 'Alex Morgan shared 3 sessions', when: '9:41' },
  { who: 'AM', text: 'Report ready for Alex Morgan', when: '9:44' },
  { who: 'SL', text: 'Sam moved Alex Morgan forward', when: '10:08' },
];

function ActivityScene() {
  const phase = usePhase(EVENTS.map((_, i) => 300 + i * 650));
  // Newest at the top, like the dashboard's activity feed.
  const shown = EVENTS.slice(0, phase).reverse();
  return (
    <ul className="space-y-2">
      <AnimatePresence initial={false}>
        {shown.map((e) => (
          <motion.li
            key={e.text}
            layout
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="flex items-center gap-3 rounded-lg border px-3 py-1.5 sm:py-2"
          >
            <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-[11px] font-medium">
              {e.who}
            </span>
            <span className="min-w-0 flex-1 text-sm text-pretty sm:truncate">{e.text}</span>
            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{e.when}</span>
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}

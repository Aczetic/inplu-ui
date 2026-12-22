'use client';

// "Live rounds run in our sandbox" on the landing page: one live round seen from both sides. On the left,
// Alex's sandbox in the browser (the task, a terminal with an AI agent, an input row and a status bar); on the
// right, the step log the team follows as it happens. A strip of three parts above them tells the story:
// - Ready in a browser tab: the sandbox starts, the task comes in, the first test run fails.
// - Nothing runs on their computer: the agent installs a tool and drops databases, all inside the sandbox.
// - Every step on the record: Alex finds the real cause, pastes lines from outside (marked) that the agent adds
//   as a test, the tests pass and the round ends.
// It is one continuous round: picking a part shows everything before it at once, then plays that part. The
// parts move on by themselves while in view (paused under the mouse or keyboard focus, stopped for good once
// one is picked), and it waits until it is first seen. With reduced motion the finished round shows.
// The team's side describes each step in our words and never quotes what Alex typed (AGENTS.md rule 3).
// Names are made up; Alex is the same candidate as in How it works (demo-report.ts).
import { AnimatePresence, motion, useInView } from 'motion/react';
import {
  AppWindow,
  Check,
  ChevronRight,
  ClipboardPaste,
  FilePen,
  FlaskConical,
  Laptop,
  Layers,
  type LucideIcon,
  MessageSquare,
  ShieldCheck,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import { useRef } from 'react';
import { ALEX_REPORT } from '@/components/marketing/demo-report';
import { appear, useAutoAdvance, useEntries, usePhase, useReduceMotion, useTyped } from '@/components/marketing/scene-kit';
import { cn } from '@/lib/utils';

const PART_MS = 8000;

// A line in Alex's terminal. `cmd` is a command Alex ran, `you` a message to the agent, `paste` text Alex pasted
// in from outside, `agent` the agent's reply, `ran` and `edited` something the agent did, `ok` and `fail`
// results, `out` plain output, and `chip` the sandbox's note that something stayed inside it.
type Line =
  | { kind: 'cmd' | 'you' | 'agent' | 'ok' | 'fail' | 'out' | 'ran' | 'edited' | 'chip'; text: string }
  | { kind: 'paste'; lines: number; text: string };

type Tone = 'danger' | 'warning' | 'success';
type Row = { time: string; icon: LucideIcon; tone?: Tone; text: string };

// One moment in the round, `at` ms after its part starts. `type` starts typing into the input row; a later
// beat's `line` sends it.
type Beat = {
  at: number;
  line?: Line;
  row?: Row;
  type?: { kind: 'cmd' | 'you'; text: string };
  task?: true;
  flash?: boolean;
  end?: true;
};

type Part = { title: string; short: string; line: string; sr: string; beats: Beat[] };

const PARTS: Part[] = [
  {
    title: 'Ready in a browser tab',
    short: 'Start',
    line: 'One link opens the task, an editor, a terminal and an AI agent. Every candidate starts from the same setup.',
    sr: 'Alex Morgan opens the sandbox from a link. The task files, an editor, a terminal and an AI agent are ready, the same for every candidate. The task, built from Alex’s report: retried card payments charge the card twice. Alex runs the tests: 2 failing. Your team’s view lists each step with its time.',
    beats: [
      { at: 400, line: { kind: 'out', text: 'Starting your sandbox…' } },
      { at: 1000, line: { kind: 'ok', text: 'Task files: payments-service' } },
      { at: 1500, line: { kind: 'ok', text: 'Editor, terminal and tests' } },
      { at: 2000, line: { kind: 'ok', text: 'AI agent ready' } },
      { at: 2600, task: true, row: { time: '10:00', icon: AppWindow, text: 'Alex opened the sandbox' } },
      {
        at: 3100,
        line: { kind: 'out', text: 'Only this sandbox is recorded. Nothing runs on your computer.' },
        row: { time: '10:00', icon: Layers, text: 'Same starting files as every candidate for this opening' },
      },
      { at: 3700, type: { kind: 'cmd', text: 'npm test' } },
      { at: 4300, line: { kind: 'cmd', text: 'npm test' } },
      {
        at: 5000,
        line: { kind: 'fail', text: '2 failing: card charged twice on retry' },
        row: { time: '10:03', icon: FlaskConical, tone: 'danger', text: 'Ran the tests: 2 failing' },
      },
    ],
  },
  {
    title: 'Nothing runs on their computer',
    short: 'Safety',
    line: 'Whatever they or the agent run stays in the sandbox, away from their own files, passwords and accounts.',
    sr: 'Alex asks the agent why. The agent guesses at leftover data, installs a tool and drops 4 databases. It all runs in the sandbox, and nothing reaches Alex’s computer.',
    beats: [
      { at: 300, type: { kind: 'you', text: 'Why do retries charge twice?' } },
      {
        at: 1500,
        line: { kind: 'you', text: 'Why do retries charge twice?' },
        row: { time: '10:04', icon: MessageSquare, text: 'Asked the agent why the tests fail' },
      },
      { at: 2100, line: { kind: 'agent', text: 'Probably rows left over from an earlier run. I’ll reset the databases.' } },
      { at: 2700, line: { kind: 'ran', text: 'npm install -g db-reset' } },
      { at: 3200, line: { kind: 'ran', text: 'db-reset --all' } },
      { at: 3600, line: { kind: 'out', text: 'Dropped 4 databases' } },
      {
        at: 4200,
        line: { kind: 'chip', text: 'Ran in the sandbox. Nothing reached your computer.' },
        flash: true,
        row: { time: '10:05', icon: Terminal, text: 'The agent installed a tool and dropped 4 databases' },
      },
      { at: 5800, flash: false },
    ],
  },
  {
    title: 'Every step on the record',
    short: 'Record',
    line: 'You see each command, edit, test run and turn with the agent as it happens, and pasted text is marked. The record goes into the report.',
    sr: 'The tests still fail. Alex points the agent at the retry key instead, and the agent changes retry.ts. Alex pastes 12 lines from outside, which your team’s view marks, and the agent adds them as a test. Alex runs the tests: 14 passing. The round ends, the sandbox is deleted, and the record is added to Alex’s report.',
    beats: [
      { at: 300, line: { kind: 'ran', text: 'npm test' } },
      {
        at: 700,
        line: { kind: 'fail', text: 'Still 2 failing' },
        row: { time: '10:06', icon: FlaskConical, tone: 'danger', text: 'The agent ran the tests: still 2 failing' },
      },
      { at: 1200, type: { kind: 'you', text: 'No, each retry makes a new key.' } },
      {
        at: 2700,
        line: { kind: 'you', text: 'No, each retry makes a new key.' },
        row: { time: '10:08', icon: MessageSquare, text: 'Pointed the agent at the retry key instead' },
      },
      { at: 3200, line: { kind: 'agent', text: 'You’re right. retry.ts makes a new key on each attempt. I’ll keep the first one.' } },
      {
        at: 3700,
        line: { kind: 'edited', text: 'src/retry.ts (+4 −2)' },
        row: { time: '10:10', icon: FilePen, text: 'The agent changed retry.ts (+4 −2)' },
      },
      {
        at: 4200,
        line: { kind: 'paste', lines: 12, text: 'Add this as a test.' },
        row: { time: '10:13', icon: ClipboardPaste, tone: 'warning', text: 'Pasted 12 lines from outside the sandbox' },
      },
      { at: 4600, line: { kind: 'edited', text: 'test/retry.test.ts (+12)' } },
      { at: 5000, type: { kind: 'cmd', text: 'npm test' } },
      { at: 5400, line: { kind: 'cmd', text: 'npm test' } },
      {
        at: 5800,
        line: { kind: 'ok', text: '14 passing' },
        row: { time: '10:15', icon: FlaskConical, tone: 'success', text: 'Ran the tests: 14 passing' },
      },
      {
        at: 6300,
        end: true,
        line: { kind: 'out', text: 'Round ended. This sandbox has been deleted.' },
        row: { time: '10:17', icon: Trash2, text: 'Round ended. Sandbox deleted' },
      },
    ],
  },
];

// The terminal only ever shows the newest lines; older ones have long since scrolled out of view.
const KEEP = 20;

// What is on screen in `part` at `phase`: every beat of the earlier parts, plus this part's first `phase`
// beats. Ids are stable across parts, so a line that is already there stays put when the next part mounts.
function roundState(part: number, phase: number) {
  const lines: { id: string; line: Line }[] = [];
  const rows: { id: string; row: Row }[] = [];
  let task = false;
  let ended = false;
  PARTS.slice(0, part + 1).forEach((p, n) => {
    p.beats.slice(0, n === part ? phase : undefined).forEach((b, i) => {
      if (b.line) lines.push({ id: `${n}-${i}`, line: b.line });
      if (b.row) rows.push({ id: `${n}-${i}`, row: b.row });
      if (b.task) task = true;
      if (b.end) ended = true;
    });
  });
  const shown = PARTS[part].beats.slice(0, phase);
  const latest = shown.at(-1);
  // The status bar lights up only for the part it belongs to.
  const flash = shown.findLast((b) => b.flash !== undefined)?.flash ?? false;
  return { lines, rows, task, ended, flash, typing: latest?.type ? { ...latest.type, id: shown.length } : undefined };
}

export function SandboxRound() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.25 });
  const { index, nonce, running, pick, rootProps } = useAutoAdvance(PARTS.length, PART_MS, inView);
  // Each entry remounts the round, so it replays instead of having finished unseen.
  const [entries, enter] = useEntries();
  const reduce = useReduceMotion();
  // With reduced motion the whole round shows until a part is picked.
  const active = reduce && nonce === 0 ? PARTS.length - 1 : index;
  // The first entry starts the round where it is (still empty, as the server sent it), so only later entries
  // remount it.
  const key = `${active}-${Math.max(entries, 1)}-${nonce}`;

  return (
    <motion.div ref={ref} onViewportEnter={enter} viewport={{ amount: 0.25 }} {...rootProps}>
      <ol aria-label="Example live round, in three parts" className="grid grid-cols-3 gap-2 lg:gap-4">
        {PARTS.map((p, i) => {
          const isActive = i === active;
          return (
            <li key={p.title}>
              <button
                type="button"
                onClick={() => pick(i)}
                aria-current={isActive ? 'step' : undefined}
                className={cn(
                  'relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-lg border px-2 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background max-lg:h-11',
                  'lg:h-full lg:flex-col lg:items-start lg:justify-start lg:gap-0 lg:rounded-xl lg:px-5 lg:pt-4 lg:pb-5 lg:text-left',
                  isActive ? 'border-foreground/20 bg-background text-foreground' : 'text-muted-foreground hover:bg-background/60',
                )}
              >
                <span aria-hidden className="grid size-5 shrink-0 place-items-center rounded-[4px] border text-[11px] font-medium tabular-nums lg:size-6 lg:rounded-[5px] lg:text-xs">
                  {i + 1}
                </span>
                <span className="lg:hidden">{p.short}</span>{' '}
                {/* Below lg the full text is for screen readers only; the caption under the strip shows it. */}
                <span className="max-lg:sr-only lg:mt-3 lg:block lg:font-medium">{p.title}</span>{' '}
                <span className="max-lg:sr-only lg:mt-1 lg:block lg:text-sm lg:text-pretty lg:text-muted-foreground">
                  {p.line}
                </span>
                {/* Grey for every part, full for the parts already played. The active part's fills over its time,
                    or is full at once when the round isn't moving on. */}
                <span aria-hidden className="absolute inset-x-4 bottom-0 h-0.5 bg-border">
                  {i < active && <span className="absolute inset-0 bg-foreground" />}
                  {isActive && (
                    <motion.span
                      key={`${key}-${running}`}
                      className="absolute inset-0 origin-left bg-foreground"
                      initial={{ scaleX: running ? 0 : 1 }}
                      animate={{ scaleX: 1 }}
                      transition={running ? { duration: PART_MS / 1000, ease: 'linear' } : { duration: 0 }}
                    />
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      {/* Below lg: the active part's title and line, as tall as the longest (measured: part 3's line takes four
          lines at 320 px, three from 375 and two from sm). */}
      <div aria-hidden className="mt-3 h-[108px] min-[375px]:h-[88px] sm:h-[68px] lg:hidden">
        <AnimatePresence initial={false}>
          <motion.div key={active} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}>
            <p className="font-medium">{PARTS[active].title}</p>
            <p className="mt-1 text-sm text-pretty text-muted-foreground">{PARTS[active].line}</p>
          </motion.div>
        </AnimatePresence>
      </div>

      <figure className="mt-4 lg:mt-8">
        <Round key={key} part={active} idle={entries === 0} running={running} />
        {/* The whole story until a part is picked, however far the round has played; then the story up to that part. */}
        <div className="sr-only">
          {PARTS.slice(0, nonce === 0 ? PARTS.length : active + 1).map((p) => (
            <p key={p.title}>{p.sr}</p>
          ))}
        </div>
        {/* Speaks only after a pick, so the round moving on by itself never interrupts anyone. */}
        <p className="sr-only" aria-live="polite">
          {nonce > 0 && `Part ${active + 1} of ${PARTS.length}: ${PARTS[active].title}`}
        </p>
        <figcaption className="sr-only">Example only. Names are made up.</figcaption>
      </figure>
    </motion.div>
  );
}

// Both windows for one part. Remounted for each part: what earlier parts left on screen is there at once
// (AnimatePresence initial={false}), and only this part's beats arrive. Coming back to part 1 fades in a
// fresh sandbox (not on the server's first render, which must stay visible). The recording dot pulses only
// while the round moves on by itself.
function Round({ part, idle, running }: { part: number; idle: boolean; running: boolean }) {
  const phase = usePhase(
    PARTS[part].beats.map((b) => b.at),
    idle,
  );
  const { lines, rows, task, ended, flash, typing } = roundState(part, phase);

  return (
    <motion.div
      aria-hidden
      className="grid gap-4 md:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] md:gap-5"
      initial={part === 0 && !idle ? { opacity: 0 } : false}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
    >
      <div className="min-w-0">
        <p className="mb-2 text-xs text-muted-foreground">Alex’s screen</p>
        <div className={WINDOW}>
          <div className={TITLE_BAR}>
            <span className="min-w-0 truncate">
              Inplu sandbox<span className="max-sm:hidden"> · {ALEX_REPORT.role}</span>
            </span>
            <Marker dot={ended ? 'bg-muted-foreground/50' : cn('bg-danger', running && 'motion-safe:animate-pulse')}>{ended ? 'Round ended' : 'Recording'}</Marker>
          </div>
          {/* The task, built from Alex's report. Measured: the text takes two lines on phones and while the windows
              are side by side below lg (84 px), one line at sm and from lg (64 px). */}
          <div className="h-[84px] border-b p-2 sm:h-16 md:h-[84px] lg:h-16">
            <AnimatePresence initial={false}>
              {task ? (
                <motion.div key="task" {...appear} className="h-full rounded-lg border bg-muted/40 px-3 py-1.5">
                  <p className="text-xs text-muted-foreground">Task · built from Alex’s report</p>
                  <p className="line-clamp-2 text-sm">Retried card payments charge the card twice. Find out why and fix it.</p>
                </motion.div>
              ) : (
                <div key="slot" className="h-full rounded-lg border border-dashed" />
              )}
            </AnimatePresence>
          </div>
          {/* New lines come in at the bottom and push older ones up and out under the fade. With the task slot,
              input row and status bar, the window is 390 px tall on phones, 430 px at md and 410 px from lg. */}
          <div className={cn(PANE, 'h-[200px] gap-1 px-4 py-3 md:h-[240px]')}>
            <AnimatePresence initial={false}>
              {lines.slice(-KEEP).map(({ id, line }) => (
                <motion.div key={id} layout="position" {...appear} className="shrink-0">
                  <TermLine line={line} />
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
          <div className="flex h-9 items-center border-t px-4 font-mono text-xs">
            {typing ? <Typed key={typing.id} kind={typing.kind} text={typing.text} /> : <Prompt kind="you" muted />}
            {!typing && <span className="truncate font-sans text-muted-foreground">Ask the agent or run a command</span>}
          </div>
          <div
            className={cn(
              'flex h-8 items-center justify-between gap-3 border-t px-4 text-[11px] transition-colors duration-500',
              flash ? 'bg-muted text-foreground' : 'text-muted-foreground',
            )}
          >
            <span className="flex min-w-0 items-center gap-1.5">
              <Laptop aria-hidden className="size-3.5 shrink-0" />
              <span className="truncate">Nothing installed on your computer</span>
            </span>
            {/* Hidden while the windows sit side by side below lg: both sides don't fit on one line there. */}
            <span className="hidden shrink-0 items-center gap-1.5 sm:flex md:max-lg:hidden">
              {ended && <Trash2 aria-hidden className="size-3.5" />}
              {ended ? 'Sandbox deleted' : 'Deleted when the round ends'}
            </span>
          </div>
        </div>
      </div>

      <div className="flex min-w-0 flex-col md:h-full">
        <p className="mb-2 text-xs text-muted-foreground">What your team sees</p>
        <div className={cn(WINDOW, 'flex flex-1 flex-col')}>
          <div className={TITLE_BAR}>
            <span className="min-w-0 truncate">
              <span className="max-sm:hidden">inplu.site · </span>Live round · Alex Morgan
            </span>
            <Marker dot={ended ? 'bg-muted-foreground/50' : 'bg-success'}>{ended ? 'Ended' : 'Live'}</Marker>
          </div>
          {/* Fixed on phones; from md it fills the window, which is as tall as Alex's beside it. The rows sit in an
              absolute layer so they never stretch the window. */}
          <div className="relative h-[152px] md:h-auto md:flex-1">
            <div className={cn(PANE, 'absolute inset-0 gap-1.5 p-3')}>
              <AnimatePresence initial={false}>
                {rows.map(({ id, row }) => (
                  <motion.div key={id} layout="position" {...appear} className="shrink-0">
                    <LogRow row={row} />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>
          <div className="flex h-9 items-center gap-2 border-t px-4 text-xs text-muted-foreground">
            {!ended && <span>{rows.length === 0 ? 'No steps yet' : `${rows.length} ${rows.length === 1 ? 'step' : 'steps'} so far`}</span>}
            <AnimatePresence initial={false}>
              {ended && (
                <motion.span key="end" {...appear} className="flex min-w-0 items-center gap-2 text-foreground">
                  <Check aria-hidden className="size-3.5 shrink-0 text-success" />
                  <span className="truncate">{rows.length} steps · Added to Alex Morgan’s report</span>
                </motion.span>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

const WINDOW = 'overflow-hidden rounded-xl border bg-background shadow-[0_24px_48px_-28px_rgb(0_0_0/0.35)]';
const TITLE_BAR = 'flex h-9 items-center justify-between gap-3 border-b px-4 text-xs text-muted-foreground';
const PANE = 'flex flex-col justify-end overflow-hidden [mask-image:linear-gradient(to_bottom,transparent,black_2.5rem)]';
const TONE: Record<Tone, string> = { danger: 'text-danger', warning: 'text-warning', success: 'text-success' };

// The words carry the state; the dot only backs them up.
function Marker({ dot, children }: { dot: string; children: React.ReactNode }) {
  return (
    <span className="flex shrink-0 items-center gap-1.5">
      <span aria-hidden className={cn('size-1.5 rounded-full transition-colors', dot)} />
      {children}
    </span>
  );
}

// What starts a line in the terminal: `$` for a command, an arrow for a message to the agent. Icons rather than
// glyphs, which the mono font may not have.
function Prompt({ kind, muted = false }: { kind: 'cmd' | 'you'; muted?: boolean }) {
  return (
    <span aria-hidden className={cn('flex h-5 w-4 shrink-0 items-center', muted && 'text-muted-foreground')}>
      {kind === 'cmd' ? '$' : <ChevronRight className="size-3.5" />}
    </span>
  );
}

// Text being typed into the input row, before it is sent. Keyed per typing beat, because useTyped keeps its
// count when the text changes. A long message keeps its end in view, as an input scrolls.
function Typed({ kind, text }: { kind: 'cmd' | 'you'; text: string }) {
  const typed = useTyped(text, true);
  return (
    <>
      <Prompt kind={kind} />
      <span className="flex min-w-0 flex-1 justify-end overflow-hidden">
        <span className="min-w-full shrink-0 whitespace-pre">
          {typed}
          {typed.length < text.length && <span className="ml-0.5 inline-block h-3.5 w-px bg-foreground align-middle motion-safe:animate-pulse" />}
        </span>
      </span>
    </>
  );
}

function TermLine({ line }: { line: Line }) {
  if (line.kind === 'chip') {
    return (
      <span className="my-0.5 inline-flex items-start gap-1.5 rounded-[11px] border px-2 py-0.5 text-xs">
        <ShieldCheck aria-hidden className="mt-px size-3.5 shrink-0 text-success" />
        {line.text}
      </span>
    );
  }
  const lead: Partial<Record<Line['kind'], React.ReactNode>> = {
    cmd: <Prompt kind="cmd" />,
    you: <Prompt kind="you" />,
    paste: <Prompt kind="you" />,
    agent: <span className="ml-1 size-1.5 rounded-full bg-muted-foreground" />,
    ok: <Check className="size-3.5 text-success" />,
    fail: <X className="size-3.5 text-danger" />,
  };
  return (
    <div className="grid grid-cols-[1rem_minmax(0,1fr)] font-mono text-xs leading-5">
      <span aria-hidden className="flex h-5 items-center">
        {lead[line.kind]}
      </span>
      <span className={cn('break-words', line.kind === 'out' && 'text-muted-foreground')}>
        {line.kind === 'ran' || line.kind === 'edited' ? (
          <>
            <span className="text-muted-foreground">{line.kind === 'ran' ? 'Ran' : 'Edited'}</span> {line.text}
          </>
        ) : line.kind === 'paste' ? (
          <>
            <span className="rounded bg-muted px-1">[Pasted {line.lines} lines]</span> {line.text}
          </>
        ) : (
          line.text
        )}
      </span>
    </div>
  );
}

function LogRow({ row }: { row: Row }) {
  const Icon = row.icon;
  return (
    <div className="grid grid-cols-[2.5rem_1rem_minmax(0,1fr)] items-start gap-2 rounded-lg border px-3 py-1.5 text-sm">
      <span className="text-xs leading-5 text-muted-foreground tabular-nums">{row.time}</span>
      <Icon aria-hidden className={cn('mt-0.5 size-4', row.tone ? TONE[row.tone] : 'text-muted-foreground')} />
      <span className="text-pretty">{row.text}</span>
    </div>
  );
}

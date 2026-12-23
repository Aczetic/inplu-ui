'use client';

// "Take-home tasks run in a sandbox" on the landing page: one take-home seen from both sides. On the left,
// the sandbox on Alex's own computer (the task, a terminal with an AI agent, an input row and a status bar); on
// the right, the step log the team follows, with the day and time of each step. A strip of three parts above
// them tells the story, over five days:
// - One command to start: the sandbox is set up, walled off from the rest of the computer, and the first test
//   run fails.
// - Their computer stays safe: on Tuesday the agent installs a tool and drops databases, all inside the sandbox.
// - Every step on the record: from Wednesday to Friday Alex finds the real cause, pastes lines from outside
//   (marked) that the agent adds as a test, the tests pass, and Alex submits.
// It is one continuous story: picking a part shows everything before it at once, then plays that part. The
// parts move on by themselves while in view (paused under the mouse or keyboard focus, stopped for good once
// one is picked), and it waits until it is first seen. With reduced motion the finished take-home shows.
// The team's side describes each step in our words and never quotes what Alex typed (AGENTS.md rule 3).
// Names are made up; Alex is the same candidate as in How it works (demo-report.ts).
import { AnimatePresence, motion, useInView } from 'motion/react';
import {
  Check,
  ChevronRight,
  ClipboardPaste,
  FilePen,
  FlaskConical,
  Layers,
  type LucideIcon,
  MessageSquare,
  Play,
  Send,
  ShieldCheck,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import { appear, useAutoAdvance, useEntries, usePhase, useReduceMotion, useTyped } from '@/components/marketing/scene-kit';
import { WINDOW_LOOK } from '@/components/marketing/window-look';
import { cn } from '@/lib/utils';

const PART_MS = 9000;

// A line in Alex's terminal. `cmd` is a command Alex ran, `you` a message to the agent, `paste` text Alex pasted
// in from outside, `agent` the agent's reply, `ran` and `edited` something the agent did, `ok` and `fail`
// results, `out` plain output, `chip` the sandbox's note that something stayed inside it, and `day` a divider
// where a new day's work starts.
type Line =
  | { kind: 'cmd' | 'you' | 'agent' | 'ok' | 'fail' | 'out' | 'ran' | 'edited' | 'chip' | 'day'; text: string }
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
    title: 'One command to start',
    short: 'Start',
    line: 'One command sets up the sandbox on their computer, with the task files and an AI agent inside, the same for every candidate.',
    sr: 'Alex Morgan starts the take-home with one command. The sandbox is set up on Alex’s computer, walled off from the rest of it, with the task files and an AI agent inside, the same for every candidate for the opening. The task: retried card payments charge the card twice. Alex runs the tests: 2 failing. Your team’s view lists each step with its day and time.',
    beats: [
      { at: 300, type: { kind: 'cmd', text: 'inplu start' } },
      { at: 900, line: { kind: 'cmd', text: 'inplu start' } },
      { at: 1300, line: { kind: 'out', text: 'Setting up a sandbox on this computer…' } },
      { at: 1800, line: { kind: 'ok', text: 'Task files: payments-service' } },
      { at: 2200, line: { kind: 'ok', text: 'AI agent ready inside the sandbox' } },
      { at: 2600, line: { kind: 'ok', text: 'No access to your files, passwords or accounts' } },
      {
        at: 3100,
        line: { kind: 'out', text: 'Only this sandbox is recorded.' },
        row: { time: 'Mon 10:02', icon: Play, text: 'Alex started the take-home' },
      },
      { at: 3500, task: true, row: { time: 'Mon 10:02', icon: Layers, text: 'Same task and setup as every candidate for this opening' } },
      { at: 4100, type: { kind: 'cmd', text: 'npm test' } },
      { at: 4700, line: { kind: 'cmd', text: 'npm test' } },
      {
        at: 5300,
        line: { kind: 'fail', text: '2 failing: card charged twice on retry' },
        row: { time: 'Mon 10:06', icon: FlaskConical, tone: 'danger', text: 'Ran the tests: 2 failing' },
      },
    ],
  },
  {
    title: 'Their computer stays safe',
    short: 'Safety',
    line: 'Whatever they or the agent run stays inside the sandbox, away from their own files, passwords and accounts.',
    sr: 'On Tuesday, Alex asks the agent why the tests fail. The agent guesses at leftover data, installs a tool and drops 4 databases. It all runs inside the sandbox, and the rest of Alex’s computer isn’t touched.',
    beats: [
      { at: 300, line: { kind: 'day', text: 'Tuesday' } },
      { at: 600, type: { kind: 'you', text: 'Why do retries charge twice?' } },
      {
        at: 1800,
        line: { kind: 'you', text: 'Why do retries charge twice?' },
        row: { time: 'Tue 19:40', icon: MessageSquare, text: 'Asked the agent why the tests fail' },
      },
      { at: 2400, line: { kind: 'agent', text: 'Probably rows left over from an earlier run. I’ll reset the databases.' } },
      { at: 3000, line: { kind: 'ran', text: 'npm install -g db-reset' } },
      { at: 3500, line: { kind: 'ran', text: 'db-reset --all' } },
      { at: 3900, line: { kind: 'out', text: 'Dropped 4 databases' } },
      {
        at: 4500,
        line: { kind: 'chip', text: 'Ran inside the sandbox. The rest of your computer wasn’t touched.' },
        flash: true,
        row: { time: 'Tue 19:42', icon: Terminal, text: 'The agent installed a tool and dropped 4 databases' },
      },
      { at: 6100, flash: false },
    ],
  },
  {
    title: 'Every step on the record',
    short: 'Record',
    line: 'You see each command, edit, test run and turn with the agent, with the day and time, and pasted text is marked. The record goes into the report.',
    sr: 'From Wednesday to Friday: the tests still fail, so Alex points the agent at the retry key instead, and the agent changes retry.ts. Alex pastes 12 lines from outside, which your team’s view marks, and the agent adds them as a test. The tests pass: 14 passing. Alex submits, the sandbox is removed from Alex’s computer, and the record is added to Alex’s report.',
    beats: [
      { at: 300, line: { kind: 'day', text: 'Wednesday' } },
      { at: 500, line: { kind: 'ran', text: 'npm test' } },
      {
        at: 900,
        line: { kind: 'fail', text: 'Still 2 failing' },
        row: { time: 'Wed 21:05', icon: FlaskConical, tone: 'danger', text: 'The agent ran the tests: still 2 failing' },
      },
      { at: 1300, type: { kind: 'you', text: 'No, each retry makes a new key.' } },
      {
        at: 2500,
        line: { kind: 'you', text: 'No, each retry makes a new key.' },
        row: { time: 'Wed 21:08', icon: MessageSquare, text: 'Pointed the agent at the retry key instead' },
      },
      { at: 3000, line: { kind: 'agent', text: 'You’re right. retry.ts makes a new key on each attempt. I’ll keep the first one.' } },
      {
        at: 3500,
        line: { kind: 'edited', text: 'src/retry.ts (+4 −2)' },
        row: { time: 'Wed 21:15', icon: FilePen, text: 'The agent changed retry.ts (+4 −2)' },
      },
      {
        at: 3900,
        line: { kind: 'paste', lines: 12, text: 'Add this as a test.' },
        row: { time: 'Wed 21:30', icon: ClipboardPaste, tone: 'warning', text: 'Pasted 12 lines from outside the sandbox' },
      },
      { at: 4300, line: { kind: 'edited', text: 'test/retry.test.ts (+12)' } },
      { at: 4700, line: { kind: 'day', text: 'Friday' } },
      { at: 5000, type: { kind: 'cmd', text: 'npm test' } },
      { at: 5400, line: { kind: 'cmd', text: 'npm test' } },
      {
        at: 5800,
        line: { kind: 'ok', text: '14 passing' },
        row: { time: 'Fri 16:12', icon: FlaskConical, tone: 'success', text: 'Ran the tests: 14 passing' },
      },
      { at: 6200, type: { kind: 'cmd', text: 'inplu submit' } },
      { at: 6700, line: { kind: 'cmd', text: 'inplu submit' } },
      {
        at: 6800,
        end: true,
        line: { kind: 'out', text: 'Submitted. The sandbox has been removed from this computer.' },
        row: { time: 'Fri 16:20', icon: Send, text: 'Submitted. Sandbox removed' },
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
  // The windows, not the strip, start the round and keep it moving: on phones the strip is well above them,
  // so a reader reaching the windows sees the round from its start.
  const windows = useRef<HTMLElement>(null);
  const inView = useInView(windows, { amount: 0.4 });
  const { index, nonce, running, pick, rootProps } = useAutoAdvance(PARTS.length, PART_MS, inView);
  // Each entry remounts the round, so it replays instead of having finished unseen.
  const [entries, enter] = useEntries();
  const reduce = useReduceMotion();
  // With reduced motion the whole round shows until a part is picked.
  const active = reduce && nonce === 0 ? PARTS.length - 1 : index;
  // The first entry starts the round where it is (still empty, as the server sent it), so only later entries
  // remount it.
  const key = `${active}-${Math.max(entries, 1)}-${nonce}`;
  // Whether this part 1 came round by itself after part 3 (not picked, not a new entry): then it opens with its
  // first beats already in place, so neither window stands empty (see Round's `resume`).
  const [last, setLast] = useState({ active, entries, nonce });
  const [looped, setLooped] = useState(false);
  if (last.active !== active || last.entries !== entries || last.nonce !== nonce) {
    setLast({ active, entries, nonce });
    setLooped(active === 0 && last.active === PARTS.length - 1 && last.entries === entries && last.nonce === nonce);
  }

  return (
    <motion.div {...rootProps}>
      <ol aria-label="Example take-home, in three parts" className="grid grid-cols-3 gap-2 lg:gap-4">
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
                <span aria-hidden className="grid size-5 shrink-0 place-items-center rounded-[4px] border text-xs font-medium tabular-nums lg:size-6 lg:rounded-[5px]">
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
      {/* The text sits at the bottom of the space, so the gap above the windows stays the same for every part. */}
      <div aria-hidden className="relative mt-3 h-[108px] min-[375px]:h-[88px] sm:h-[68px] lg:hidden">
        <AnimatePresence initial={false}>
          <motion.div key={active} className="absolute inset-x-0 bottom-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}>
            <p className="font-medium">{PARTS[active].title}</p>
            <p className="mt-1 text-sm text-balance text-muted-foreground">{PARTS[active].line}</p>
          </motion.div>
        </AnimatePresence>
      </div>

      <motion.figure ref={windows} onViewportEnter={enter} viewport={{ amount: 0.4 }} className="mt-4 lg:mt-8">
        <Round key={key} part={active} idle={entries === 0} running={running} resume={looped} />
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
      </motion.figure>
    </motion.div>
  );
}

// When part 1 comes round again after part 3, it opens with its beats up to the task already shown.
const RESUME_BEATS = PARTS[0].beats.findIndex((b) => b.task) + 1;

// Both windows for one part. Remounted for each part: what earlier parts left on screen is there at once
// (AnimatePresence initial={false}), and only this part's beats arrive. Coming back to part 1 fades in a
// fresh sandbox (not on the server's first render, which must stay visible); when it came round by itself
// (`resume`), its first beats are already in place and the rest keep their spacing, so neither window is
// ever empty. The recording dot pulses only while the round moves on by itself.
function Round({ part, idle, running, resume }: { part: number; idle: boolean; running: boolean; resume: boolean }) {
  const beats = PARTS[part].beats;
  const skip = resume ? RESUME_BEATS : 0;
  const offset = skip ? beats[skip - 1].at : 0;
  const phase =
    skip +
    usePhase(
      beats.slice(skip).map((b) => b.at - offset),
      idle,
    );
  const { lines, rows, task, ended, flash, typing } = roundState(part, phase);
  const terminal = useWholeEntries();
  const log = useWholeEntries();

  return (
    <motion.div
      aria-hidden
      className="grid gap-4 md:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] md:gap-5"
      initial={part === 0 && !idle ? { opacity: resume ? 0.5 : 0 } : false}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
    >
      <div className="min-w-0">
        <p className="mb-2 text-xs text-muted-foreground">Alex’s computer</p>
        <div className={WINDOW}>
          <div className={TITLE_BAR}>
            <span className="min-w-0 truncate">Terminal · Inplu sandbox</span>
            <Marker dot={ended ? 'bg-muted-foreground/50' : cn('bg-danger', running && 'motion-safe:animate-pulse')}>{ended ? 'Submitted' : 'Recording'}</Marker>
          </div>
          {/* The take-home task. Measured: the text takes two lines on phones and while the windows
              are side by side below lg (84 px), one line at sm and from lg (64 px). */}
          <div className="h-[84px] border-b p-2 sm:h-16 md:h-[84px] lg:h-16">
            <AnimatePresence initial={false}>
              {task ? (
                <motion.div key="task" {...appear} className="h-full rounded-lg border bg-muted/40 px-3 py-1.5">
                  <p className="text-xs text-muted-foreground">Take-home · 7 days to submit</p>
                  <p className="line-clamp-2 text-sm">Retried card payments charge the card twice. Find out why and fix it.</p>
                </motion.div>
              ) : (
                <div key="slot" className="h-full rounded-lg border border-dashed" />
              )}
            </AnimatePresence>
          </div>
          {/* Lines fill from the top; once the pane is full the oldest go, a whole line at a time. With the task
              slot, input row and status bar, the window is 390 px tall on phones, 430 px at md and 410 px from lg. */}
          <div ref={terminal} className={cn(PANE, 'h-[200px] gap-1 px-4 py-3 md:h-[240px]')}>
            <AnimatePresence initial={false}>
              {lines.slice(-KEEP).map(({ id, line }) => (
                <motion.div key={id} {...appear} className="shrink-0">
                  <TermLine line={line} />
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
          <div className="flex h-9 items-center border-t px-4 font-mono text-xs">
            {typing ? <Typed key={typing.id} kind={typing.kind} text={typing.text} /> : <Prompt kind="you" muted />}
            {!typing && <span className="truncate font-sans text-muted-foreground">Ask the agent or run a command</span>}
          </div>
          {/* Lights up green when part 2's chip appears, echoing its shield, then goes back. */}
          <div
            className={cn(
              'flex h-8 items-center justify-between gap-3 border-t px-4 text-xs transition-colors duration-500',
              flash ? 'border-success/40 bg-success/15 text-foreground' : 'text-muted-foreground',
            )}
          >
            <span className="flex min-w-0 items-center gap-1.5">
              <ShieldCheck aria-hidden className={cn('size-3.5 shrink-0 transition-colors duration-500', flash && 'text-success')} />
              <span className="truncate">Walled off from the rest of your computer</span>
            </span>
            {/* Hidden while the windows sit side by side below lg: both sides don't fit on one line there. */}
            <span className="hidden shrink-0 items-center gap-1.5 sm:flex md:max-lg:hidden">
              {ended && <Trash2 aria-hidden className="size-3.5" />}
              {ended ? 'Sandbox removed' : 'Removed when you submit'}
            </span>
          </div>
        </div>
      </div>

      <div className="flex min-w-0 flex-col md:h-full">
        <p className="mb-2 text-xs text-muted-foreground">What your team sees</p>
        <div className={cn(WINDOW, '@container flex flex-1 flex-col')}>
          {/* The address shows only where the window is wide enough for all of the title. */}
          <div className={TITLE_BAR}>
            <span className="min-w-0 whitespace-nowrap">
              <span className="@max-md:hidden">inplu.site · </span>Take-home · Alex Morgan
            </span>
            <Marker dot={ended ? 'bg-success' : 'bg-info'}>{ended ? 'Submitted' : 'In progress'}</Marker>
          </div>
          {/* Fixed on phones (room for five rows at 375 px); from md it fills the window, which is as tall as
              Alex's beside it. Rows fill from the top, and once it's full the oldest go. They sit in an absolute
              layer so they never stretch the window. */}
          <div className="relative h-[280px] md:h-auto md:flex-1">
            <div ref={log} className={cn(PANE, 'absolute inset-0 gap-1.5 p-3')}>
              <AnimatePresence initial={false}>
                {rows.map(({ id, row }) => (
                  <motion.div key={id} {...appear} className="shrink-0">
                    <LogRow row={row} />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>
          {/* As tall as Alex's status bar, on one line: where the window is under 24rem wide (phones, and side by
              side below lg) the end line is the short one. */}
          <div className="flex h-8 items-center gap-2 border-t px-4 text-xs whitespace-nowrap text-muted-foreground">
            {!ended && <span>{rows.length === 0 ? 'No steps yet' : `${rows.length} ${rows.length === 1 ? 'step' : 'steps'} so far`}</span>}
            <AnimatePresence initial={false}>
              {ended && (
                <motion.span key="end" {...appear} className="flex min-w-0 items-center gap-2 text-foreground">
                  <Check aria-hidden className="size-3.5 shrink-0 text-success" />
                  <span className="@max-sm:hidden">{rows.length} steps over 5 days · Added to Alex Morgan’s report</span>
                  <span className="@sm:hidden">{rows.length} steps · Added to the report</span>
                </motion.span>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

const WINDOW = cn(WINDOW_LOOK, 'overflow-hidden bg-background');
const TITLE_BAR = 'flex h-9 items-center justify-between gap-3 border-b px-4 text-xs text-muted-foreground';
const PANE = 'relative flex flex-col overflow-hidden';
const TONE: Record<Tone, string> = { danger: 'text-danger', warning: 'text-warning', success: 'text-success' };

// Keeps a pane (the terminal, the team's log) showing whole entries only: once they no longer fit, the oldest
// are hidden, so the newest stay in view and the first one shown is never cut in half. Checked before every
// paint and whenever the pane changes size. Returns the ref for the pane, whose children are the entries.
function useWholeEntries() {
  const ref = useRef<HTMLDivElement>(null);
  const fit = () => {
    const pane = ref.current;
    if (!pane) return;
    const items = [...pane.children] as HTMLElement[];
    items.forEach((el) => (el.hidden = false));
    const end = items.at(-1);
    if (!end) return;
    const style = getComputedStyle(pane);
    const room = pane.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    const bottom = end.offsetTop + end.offsetHeight;
    let first = 0;
    while (first < items.length - 1 && bottom - items[first].offsetTop > room) first++;
    items.slice(0, first).forEach((el) => (el.hidden = true));
  };
  useLayoutEffect(fit);
  useLayoutEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(fit);
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return ref;
}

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
  if (line.kind === 'day') {
    return (
      <span className="flex items-center gap-2 py-1 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        {line.text}
        <span className="h-px flex-1 bg-border" />
      </span>
    );
  }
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
      <span className={cn('break-words text-pretty', line.kind === 'out' && 'text-muted-foreground')}>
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

// Where the team's window is very narrow (under 20rem: a 320 px phone, and side by side at md), the day and time
// sit on a line of their own above the text, which would otherwise be squeezed into a thin column.
function LogRow({ row }: { row: Row }) {
  const Icon = row.icon;
  return (
    <div className="grid grid-cols-[1rem_minmax(0,1fr)] items-start gap-x-2 rounded-lg border px-3 py-1.5 text-sm @xs:grid-cols-[4rem_1rem_minmax(0,1fr)]">
      <span className="col-start-2 text-xs leading-4 whitespace-nowrap text-muted-foreground tabular-nums @xs:col-start-auto @xs:leading-5">{row.time}</span>
      <Icon
        aria-hidden
        className={cn('col-start-1 row-start-2 mt-0.5 size-4 @xs:col-start-auto @xs:row-start-auto', row.tone ? TONE[row.tone] : 'text-muted-foreground')}
      />
      <span className="col-start-2 row-start-2 text-pretty @xs:col-start-auto @xs:row-start-auto">{row.text}</span>
    </div>
  );
}

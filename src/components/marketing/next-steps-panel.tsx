'use client';

// The "Know what to ask next" panel on the landing page. When it scrolls into view, the questions appear
// one by one, and the interview on the right plays like a real chat: a typing indicator, the interviewer's
// question, the candidate typing, their answer, then the note that a summary went into the report.
// It plays once. With reduced motion everything shows straight away.
import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react';
import { Check } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

// Example questions from a report, each pointing at the session it came from. Made up.
const QUESTIONS = [
  { text: 'You found the cause of the timeout bug. Walk me through how you narrowed it down.', source: 'Session 2 · strong root-cause work' },
  { text: 'Tests ran only at the end of each change. How would you check a fix for a flaky failure before merging?', source: 'Session 1 · verification' },
  { text: 'You kept the agent’s rewrite of the retry logic without reading it. What would you look for now?', source: 'Session 3 · understanding' },
];

// When each part of the chat appears, in milliseconds after the panel comes into view.
const CHAT = {
  interviewerTyping: 700,
  interviewer: 1800,
  candidateTyping: 2600,
  candidate: 4300,
  summary: 5000,
};

export function NextStepsPanel() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const reduce = useReducedMotion();
  const [elapsed, setElapsed] = useState(0);

  // Counts up in steps once the panel is seen; each chat part shows when its time has passed.
  useEffect(() => {
    if (!inView || reduce) return;
    const timers = Object.values(CHAT).map((ms) => setTimeout(() => setElapsed(ms), ms));
    return () => timers.forEach(clearTimeout);
  }, [inView, reduce]);

  const at = (ms: number) => reduce || elapsed >= ms;
  const between = (from: number, to: number) => !reduce && elapsed >= from && elapsed < to;

  return (
    <div ref={ref} className="grid divide-y overflow-hidden rounded-2xl border bg-card md:grid-cols-2 md:divide-x md:divide-y-0">
      <div className="p-6 sm:p-8">
        <p className="text-sm text-muted-foreground">In every report</p>
        <h3 className="mt-1 text-lg font-semibold tracking-tight">Questions for the next round</h3>
        <p className="mt-2 text-[15px] leading-relaxed text-pretty text-muted-foreground">
          Tied to moments in the candidate’s sessions: where they were strong, and where to push.
        </p>
        <ol className="mt-6 divide-y border-y">
          {QUESTIONS.map((q, i) => (
            <motion.li
              key={q.text}
              className="flex gap-4 py-4"
              initial={{ opacity: 0, x: -12 }}
              animate={inView ? { opacity: 1, x: 0 } : {}}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1], delay: 0.15 + i * 0.25 }}
            >
              <motion.span
                className="grid size-6 shrink-0 place-items-center rounded-[5px] border text-xs font-medium tabular-nums"
                initial={{ scale: 0.6, opacity: 0 }}
                animate={inView ? { scale: 1, opacity: 1 } : {}}
                transition={{ type: 'spring', stiffness: 420, damping: 22, delay: 0.25 + i * 0.25 }}
              >
                {i + 1}
              </motion.span>
              <div>
                <p className="text-sm text-pretty">{q.text}</p>
                <p className="mt-1 text-xs text-muted-foreground">{q.source}</p>
              </div>
            </motion.li>
          ))}
        </ol>
      </div>

      <div className="p-6 sm:p-8">
        <p className="text-sm text-muted-foreground">Before you meet them</p>
        <h3 className="mt-1 text-lg font-semibold tracking-tight">A first interview, run by us</h3>
        <p className="mt-2 text-[15px] leading-relaxed text-pretty text-muted-foreground">
          We talk to each candidate about their own sessions and add what they said to the report, so you meet the right people already
          knowing where they stand.
        </p>
        {/* Fixed height, so the panel doesn't grow as the messages arrive. */}
        <div className="mt-6 flex min-h-[248px] flex-col gap-3" aria-label="Example from an interview">
          <AnimatePresence initial={false}>
            {between(CHAT.interviewerTyping, CHAT.interviewer) && <Typing key="t1" side="left" />}
            {at(CHAT.interviewer) && (
              <Bubble key="q" side="left" who="Interviewer">
                In session 2 the agent suggested a longer timeout. You said no. Why?
              </Bubble>
            )}
            {between(CHAT.candidateTyping, CHAT.candidate) && <Typing key="t2" side="right" />}
            {at(CHAT.candidate) && (
              <Bubble key="a" side="right" who="Candidate">
                It would have hidden the bug. The window was in seconds and the clock in milliseconds, so I wanted a test at the boundary first.
              </Bubble>
            )}
          </AnimatePresence>
          {at(CHAT.summary) && (
            <motion.p
              className="mt-auto flex items-center gap-2 border-t pt-4 text-xs text-muted-foreground"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
            >
              <Check aria-hidden className="size-3.5 text-success" />
              Summary added to the report
            </motion.p>
          )}
        </div>
      </div>
    </div>
  );
}

// A chat message that grows out of its corner, like a message arriving.
function Bubble({ side, who, children }: { side: 'left' | 'right'; who: string; children: React.ReactNode }) {
  return (
    <motion.div
      layout
      className={cn(
        'max-w-[88%] px-4 py-3',
        side === 'left' ? 'origin-top-left rounded-2xl rounded-tl-sm bg-muted' : 'ml-auto origin-top-right rounded-2xl rounded-tr-sm border',
      )}
      initial={{ opacity: 0, scale: 0.85, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 380, damping: 28 }}
    >
      <p className="text-xs text-muted-foreground">{who}</p>
      <p className="mt-1 text-sm text-pretty">{children}</p>
    </motion.div>
  );
}

// Three dots pulsing in turn, shown while someone "types".
function Typing({ side }: { side: 'left' | 'right' }) {
  return (
    <motion.div
      layout
      className={cn('flex w-fit items-center gap-1 rounded-2xl px-4 py-3.5', side === 'left' ? 'rounded-tl-sm bg-muted' : 'ml-auto rounded-tr-sm border')}
      initial={{ opacity: 0, scale: 0.85 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.85, transition: { duration: 0.12 } }}
      aria-hidden
    >
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="size-1.5 rounded-full bg-muted-foreground"
          animate={{ opacity: [0.3, 1, 0.3] }}
          transition={{ duration: 1, repeat: Infinity, delay: i * 0.18 }}
        />
      ))}
    </motion.div>
  );
}

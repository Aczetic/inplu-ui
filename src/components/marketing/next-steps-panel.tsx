'use client';

// The "Know what to ask next" panel on the landing page. When it scrolls into view, the questions appear
// one by one, and the AI interview on the right plays like a real chat: a typing indicator, the AI
// interviewer's question, the candidate typing, their answer, then the note that a summary went into the report.
// It plays once. With reduced motion everything shows straight away.
import { AnimatePresence, motion, useInView } from 'motion/react';
import { Check } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Bubble, Typing, useReduceMotion } from '@/components/marketing/scene-kit';
import { WINDOW_LOOK } from '@/components/marketing/window-look';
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
  const reduce = useReduceMotion();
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
    // Less padding on narrow phones, where the page's own margin already takes some of the width.
    <div ref={ref} className={cn(WINDOW_LOOK, 'grid divide-y overflow-hidden bg-card md:grid-cols-2 md:divide-x md:divide-y-0')}>
      <div className="p-4 min-[375px]:p-6 sm:p-8">
        <h3 className="text-lg font-semibold tracking-tight">Questions for the next round</h3>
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
                <p className="text-sm text-balance">{q.text}</p>
                <p className="mt-1 text-xs text-muted-foreground">{q.source}</p>
              </div>
            </motion.li>
          ))}
        </ol>
      </div>

      <div className="p-4 min-[375px]:p-6 sm:p-8">
        <h3 className="text-lg font-semibold tracking-tight">Their answers, in the report</h3>
        <p className="mt-2 text-[15px] leading-relaxed text-pretty text-muted-foreground">
          An AI interview asks each candidate about their own sessions and adds what they said to the report.
        </p>
        {/* Fixed height, so the panel doesn't grow as the messages arrive. */}
        <div className="mt-6 flex min-h-[248px] flex-col gap-3" aria-label="Example from an interview">
          <AnimatePresence initial={false}>
            {between(CHAT.interviewerTyping, CHAT.interviewer) && <Typing key="t1" side="left" />}
            {at(CHAT.interviewer) && (
              <Bubble key="q" side="left" who="AI interviewer">
                In session 2 the agent suggested a longer timeout. You&nbsp;said&nbsp;no.&nbsp;Why?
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

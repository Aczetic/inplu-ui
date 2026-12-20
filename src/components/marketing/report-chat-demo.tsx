'use client';

// The "Ask about this candidate" chat at the foot of the example report. When it scrolls into view the
// question types itself into the box, it's sent, the dots show while the answer comes, then the answer
// arrives. It plays again each time it comes back into view. Made up, like the rest of the report.
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUp } from 'lucide-react';
import { useState } from 'react';
import { Bubble, Typing, usePhase, useTyped } from '@/components/marketing/scene-kit';
import { cn } from '@/lib/utils';

const QUESTION = 'How careful were they with verification?';
const ANSWER =
  'Fairly, but not every time. They ran the tests after most changes, and twice moved on while one was still failing. Ask how they decide a change is done.';

export function ReportChatDemo() {
  // Counts the times it came into view; each one remounts the chat, so it replays instead of having
  // finished unseen. It stays finished while it leaves.
  const [runs, setRuns] = useState(0);
  return (
    <motion.div onViewportEnter={() => setRuns((n) => n + 1)} viewport={{ amount: 0.6 }} className="rounded-xl border p-4">
      <p className="text-xs font-medium">Ask about this candidate</p>
      <Chat key={runs} idle={runs === 0} />
    </motion.div>
  );
}

function Chat({ idle = false }: { idle?: boolean }) {
  // typing starts → sent → answer arrives
  const phase = usePhase(idle ? [] : [300, 300 + QUESTION.length * 35 + 300, 3600]);
  const typed = useTyped(QUESTION, phase >= 1);
  const sent = phase >= 2;
  return (
    <>
      <div className="mt-3 flex min-h-[148px] flex-col justify-end gap-2" aria-label="Example question and answer">
        <AnimatePresence initial={false}>
          {sent && (
            <Bubble key="q" side="right" who="You">
              {QUESTION}
            </Bubble>
          )}
          {sent && phase < 3 && <Typing key="t" side="left" />}
          {phase >= 3 && (
            <Bubble key="a" side="left" who="Inplu">
              {ANSWER}
            </Bubble>
          )}
        </AnimatePresence>
      </div>
      <div className="mt-3 flex items-center gap-2 rounded-lg border px-3 py-2">
        <span className={cn('min-w-0 flex-1 truncate text-sm', !typed || sent ? 'text-muted-foreground' : '')}>
          {sent || !typed ? 'Ask a question' : typed}
        </span>
        <motion.span
          aria-hidden
          className="grid size-6 shrink-0 place-items-center rounded-md bg-foreground text-background"
          animate={phase === 2 ? { scale: [1, 0.9, 1] } : {}}
          transition={{ duration: 0.25 }}
        >
          <ArrowUp className="size-3.5" />
        </motion.span>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Answers come from the report only, never from the candidate’s prompts.</p>
    </>
  );
}

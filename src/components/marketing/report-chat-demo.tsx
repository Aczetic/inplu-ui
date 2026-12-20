'use client';

// The "Ask about this candidate" chat at the foot of the example report. When it scrolls into view the
// question types itself into the box, it's sent, the dots show while the answer comes, then the answer
// arrives. It plays again each time it comes back into view, and shows the answer straight away with
// reduced motion. Made up, like the rest of the report.
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUp } from 'lucide-react';
import { Bubble, Typing, useEntries, usePhase, useTyped } from '@/components/marketing/scene-kit';
import { cn } from '@/lib/utils';

const QUESTION = 'How careful were they with verification?';
const ANSWER =
  'Fairly, but not every time. They ran the tests after most changes, and twice moved on while one was still failing. Ask how they decide a change is done.';

export function ReportChatDemo() {
  // Each entry remounts the chat, so it replays instead of having finished unseen. It stays finished while it leaves.
  const [runs, enter] = useEntries();
  // min-w-0: the question typing into the one-line box must never widen the report card.
  return (
    <motion.div onViewportEnter={enter} viewport={{ amount: 0.6 }} className="min-w-0 rounded-xl border p-4">
      <p className="text-xs font-medium">Ask about this candidate</p>
      <Chat key={runs} idle={runs === 0} />
    </motion.div>
  );
}

function Chat({ idle }: { idle: boolean }) {
  // typing starts → sent → answer arrives
  const phase = usePhase([300, 300 + QUESTION.length * 35 + 300, 3600], idle);
  const typed = useTyped(QUESTION, phase >= 1);
  const sent = phase >= 2;
  return (
    <>
      {/* Two layers in one grid cell: a hidden copy of the finished chat holds its height, so nothing below
          moves when the answer arrives or the chat replays; the live messages sit on top of it. */}
      <div className="mt-3 grid">
        <div aria-hidden className="invisible col-start-1 row-start-1 flex flex-col justify-end gap-2">
          <Bubble side="right" who="You" still>
            {QUESTION}
          </Bubble>
          <Bubble side="left" who="Inplu" still>
            {ANSWER}
          </Bubble>
        </div>
        <div role="group" aria-label="Example question and answer" className="col-start-1 row-start-1 flex flex-col justify-end gap-2">
          <AnimatePresence initial={false}>
            {sent && (
              <Bubble key="q" side="right" who="You">
                {QUESTION}
              </Bubble>
            )}
            {phase >= 3 && (
              <Bubble key="a" side="left" who="Inplu">
                {ANSWER}
              </Bubble>
            )}
          </AnimatePresence>
          {/* Outside AnimatePresence, so the dots go the moment the answer comes, never both at once taller than the space held. */}
          {sent && phase < 3 && <Typing side="left" />}
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2 rounded-lg border px-3 py-2">
        {/* w-0 flex-1: the box's width comes from the card, never from the text typed into it. */}
        <span className={cn('w-0 flex-1 truncate text-sm', !typed || sent ? 'text-muted-foreground' : '')}>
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

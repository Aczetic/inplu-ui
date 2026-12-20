'use client';

// The role in the hero headline ("See how your next engineer really works with AI"), changing every few
// seconds to show Inplu isn't only for engineers. It sits on a line of its own, so the rest of the headline
// never re-flows as the word changes length. It only changes while the hero is in view, and stops for good
// on the first role after two rounds. Screen readers get a plain headline instead (see page.tsx), and
// people who ask for less motion see the first role only.
import { AnimatePresence, motion, useInView } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { useReduceMotion } from '@/components/marketing/scene-kit';

// The same roles as the page's role list (engineering, product, design, data and finance, operations).
const ROLES = ['engineer', 'product manager', 'designer', 'analyst', 'operations lead'];
const WORD_MS = 2600;
// Two full rounds, ending back on the first role.
const LAST_STEP = ROLES.length * 2;

export function HeroRoleWord() {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref);
  const reduce = useReduceMotion();
  const [step, setStep] = useState(0);
  const index = step % ROLES.length;

  useEffect(() => {
    if (reduce || !inView || step >= LAST_STEP) return;
    const timer = setTimeout(() => setStep((s) => s + 1), WORD_MS);
    return () => clearTimeout(timer);
  }, [reduce, inView, step]);

  return (
    <span ref={ref} className="relative block overflow-hidden pb-[0.08em] whitespace-nowrap">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={ROLES[index]}
          className="inline-block"
          initial={{ y: '100%', opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: '-100%', opacity: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          {ROLES[index]}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

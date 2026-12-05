'use client';

// Motion settings for the public pages: transforms are skipped for people who ask for reduced motion, and
// scrolling is smoothed (Lenis, see smooth-scroll.ts), except for people who ask for reduced motion.
import { MotionConfig, useReducedMotion } from 'motion/react';
import { useEffect } from 'react';
import 'lenis/dist/lenis.css';
import { startSmoothScroll } from '@/components/marketing/smooth-scroll';

export function MotionProvider({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();

  useEffect(() => {
    if (reduce) return;
    return startSmoothScroll();
  }, [reduce]);

  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

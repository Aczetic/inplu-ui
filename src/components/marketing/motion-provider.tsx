'use client';

// Motion settings for the public pages: transforms are skipped for people who ask for reduced motion,
// and in-page anchor links scroll smoothly (globals.css turns that off again under reduced motion).
import { MotionConfig } from 'motion/react';
import { useEffect } from 'react';

export function MotionProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const root = document.documentElement;
    const previous = root.style.scrollBehavior;
    root.style.scrollBehavior = 'smooth';
    return () => {
      root.style.scrollBehavior = previous;
    };
  }, []);

  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

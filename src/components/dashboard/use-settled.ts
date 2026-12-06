'use client';

import { useEffect, useState } from 'react';

// A value that follows `value` only once it has stopped changing for `delay` ms, so previews and checks
// don't flicker (or flag a half-typed entry) on every keystroke. The returned setter settles a value
// straight away, e.g. on blur or when a separator is typed.
export const SETTLE_MS = 400;

export function useSettled<T>(value: T, delay = SETTLE_MS): [T, (now: T) => void] {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    if (Object.is(value, settled)) return;
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, settled, delay]);
  return [settled, setSettled];
}

'use client';

// Seconds until the invite email can be sent again (2 minutes after lastEmailedAt, see resendWaitSeconds in
// src/lib/stage.ts), counting down once a second while there is a wait. 0 when Resend is available.
import { useEffect, useState } from 'react';
import { resendWaitSeconds } from '@/lib/stage';

export function useResendWait(lastEmailedAt: string | null): number {
  const [now, setNow] = useState(() => Date.now());
  const wait = resendWaitSeconds(lastEmailedAt, now);
  useEffect(() => {
    if (wait <= 0) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [wait > 0, lastEmailedAt]); // eslint-disable-line react-hooks/exhaustive-deps
  return wait;
}

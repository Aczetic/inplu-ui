'use client';

// The second step of sign-in and sign-up: six digit boxes for the emailed code.
// - Typing moves to the next box, Backspace on an empty box goes back, arrow keys move.
// - Pasting (or the phone's one-time-code suggestion) fills every box at once.
// - When all six digits are in, the code is checked straight away; a wrong or expired one clears the boxes.
// - "Resend code" unlocks after RESEND_SECONDS, counting down; a 429 from the backend restarts the
//   countdown with the time it gives.
import { LoaderCircle } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { CODE_LENGTH, CODE_VALID_MINUTES, formatCountdown, RESEND_SECONDS, verifyCode, type AuthAnswer } from '@/lib/auth';
import { LIVE_DATA } from '@/lib/live/mode';

const EMPTY = Array.from({ length: CODE_LENGTH }, () => '');

// The moment `seconds` from now, in ms (when Resend unlocks).
const secondsFromNow = (seconds: number) => Date.now() + seconds * 1000;

export function CodeStep({
  email,
  intro,
  submitLabel,
  next,
  resend,
  onBack,
  firstWait = RESEND_SECONDS,
  firstNotice = null,
}: {
  email: string;
  intro: React.ReactNode; // the sentence under the heading, e.g. "We sent a 6-digit code to …"
  submitLabel: string;
  next: string; // where to go once signed in
  resend: () => Promise<AuthAnswer>; // asks for a new code (the same call as step 1)
  onBack: () => void; // back to step 1, to use a different email
  firstWait?: number; // seconds until Resend unlocks, for the code that was just sent
  firstNotice?: string | null;
}) {
  const [digits, setDigits] = useState<string[]>(EMPTY);
  const [checking, setChecking] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(firstNotice);
  const [resending, setResending] = useState(false);
  const [resendAt, setResendAt] = useState(() => secondsFromNow(firstWait));
  const [now, setNow] = useState(() => Date.now());
  const boxes = useRef<(HTMLInputElement | null)[]>([]);

  // The countdown's clock. Twice a second, so the shown seconds never lag a whole second behind.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, []);
  const waitLeft = Math.max(0, Math.ceil((resendAt - now) / 1000));

  const focusBox = (i: number) => boxes.current[Math.min(Math.max(i, 0), CODE_LENGTH - 1)]?.focus();

  async function check(code: string) {
    setChecking(true);
    setError(null);
    const answer = await verifyCode(email, code);
    if (answer.ok) {
      setSignedIn(true);
      // A full page load, so the new cookie is sent and no redirect cached by the router is reused.
      window.location.assign(next);
      return;
    }
    setChecking(false);
    setError(answer.message);
    setDigits(EMPTY);
    // The boxes were disabled while checking; wait for them to be enabled again before focusing.
    requestAnimationFrame(() => focusBox(0));
  }

  // Puts the new digits in and checks the code once all six are there.
  function update(nextDigits: string[]) {
    setDigits(nextDigits);
    if (error) setError(null);
    if (nextDigits.every(Boolean)) check(nextDigits.join(''));
  }

  // Writes typed or pasted digits from box `start` on. A whole code always starts at the first box.
  function fill(start: number, text: string) {
    const typed = text.replace(/\D/g, '');
    if (!typed) return;
    const from = typed.length >= CODE_LENGTH ? 0 : start;
    const nextDigits = [...digits];
    typed
      .slice(0, CODE_LENGTH - from)
      .split('')
      .forEach((d, k) => (nextDigits[from + k] = d));
    update(nextDigits);
    focusBox(from + typed.length);
  }

  function onChange(i: number, value: string) {
    if (value === '') {
      const nextDigits = [...digits];
      nextDigits[i] = '';
      return update(nextDigits);
    }
    // Typing into a full box gives two characters: keep the new one.
    const fresh = digits[i] && value.length === 2 ? value.replace(digits[i], '') || value.slice(-1) : value;
    fill(i, fresh);
  }

  function onKeyDown(i: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace' && !digits[i] && i > 0) {
      e.preventDefault();
      const nextDigits = [...digits];
      nextDigits[i - 1] = '';
      update(nextDigits);
      focusBox(i - 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      focusBox(i - 1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      focusBox(i + 1);
    }
  }

  async function onResend() {
    setResending(true);
    setError(null);
    setNotice(null);
    const answer = await resend();
    setResending(false);
    if (answer.ok) {
      setNotice('We sent a new code. The earlier one no longer works.');
      setDigits(EMPTY);
      setResendAt(secondsFromNow(RESEND_SECONDS));
      focusBox(0);
    } else if (answer.status === 429) {
      setResendAt(secondsFromNow(answer.retryAfterSeconds ?? RESEND_SECONDS));
      setNotice(answer.message);
    } else {
      setError(answer.message);
    }
  }

  const complete = digits.every(Boolean);

  return (
    <div>
      <h1 className="text-lg font-semibold tracking-tight">Check your email</h1>
      <p className="mt-1 text-sm text-pretty break-words text-muted-foreground">{intro}</p>

      <form
        className="mt-6 space-y-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (complete && !checking) check(digits.join(''));
        }}
      >
        <div role="group" aria-label={`${CODE_LENGTH}-digit code`} className="grid grid-cols-6 gap-2">
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => {
                boxes.current[i] = el;
              }}
              value={d}
              onChange={(e) => onChange(i, e.target.value)}
              onKeyDown={(e) => onKeyDown(i, e)}
              onPaste={(e) => {
                e.preventDefault();
                fill(i, e.clipboardData.getData('text'));
              }}
              onFocus={(e) => e.target.select()}
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete={i === 0 ? 'one-time-code' : 'off'}
              autoFocus={i === 0}
              disabled={checking}
              aria-label={`Digit ${i + 1} of ${CODE_LENGTH}`}
              aria-invalid={error ? true : undefined}
              className="h-12 w-full min-w-0 rounded-lg border border-input bg-transparent text-center font-mono text-xl font-medium tabular-nums shadow-xs transition-[color,box-shadow,border-color] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 aria-invalid:border-danger dark:bg-input/30"
            />
          ))}
        </div>

        {error && (
          <motion.p role="alert" initial={{ opacity: 0, y: -2 }} animate={{ opacity: 1, y: 0 }} className="text-sm text-danger">
            {error}
          </motion.p>
        )}

        <div className="space-y-1 text-xs text-muted-foreground">
          <p>The code is valid for {CODE_VALID_MINUTES} minutes.</p>
          {!LIVE_DATA && <p>Demo data: any 6 digits will do.</p>}
        </div>

        <motion.div whileTap={{ scale: 0.98 }}>
          <Button type="submit" className="h-9 w-full" disabled={!complete || checking}>
            {checking && <LoaderCircle className="animate-spin" />}
            {signedIn ? 'Signed in' : checking ? 'Checking the code' : submitLabel}
          </Button>
        </motion.div>
      </form>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <Button type="button" variant="link" size="sm" className="h-auto px-0 text-muted-foreground hover:text-foreground" onClick={onBack}>
          Use a different email
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="-mr-2 tabular-nums"
          onClick={onResend}
          disabled={waitLeft > 0 || resending || checking}
        >
          {resending && <LoaderCircle className="animate-spin" />}
          {waitLeft > 0 ? `Resend code in ${formatCountdown(waitLeft)}` : 'Resend code'}
        </Button>
      </div>

      {/* Read out when it changes: a new code was sent, or why it wasn't. */}
      <p aria-live="polite" className="mt-3 text-xs text-muted-foreground empty:hidden">
        {notice}
      </p>
    </div>
  );
}

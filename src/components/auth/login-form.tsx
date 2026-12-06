'use client';

// Sign-in: the work email, then the 6-digit code we email (src/components/auth/code-step.tsx).
// The answer to "Send code" is the same whether or not the address has an account, so the form never
// says who has one. With the mock, nothing is sent and any code works.
import { LoaderCircle } from 'lucide-react';
import { motion } from 'motion/react';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ALREADY_SENT, authHref, EMAIL_PATTERN, RESEND_SECONDS, requestCode, safeNext } from '@/lib/auth';
import { AuthShell, AuthStep, AuthSwitch } from './auth-shell';
import { CodeStep } from './code-step';

/** Reads ?next= from the URL. Must sit inside a Suspense boundary. */
export function LoginFromUrl() {
  const params = useSearchParams();
  return <LoginForm next={safeNext(params.get('next'))} />;
}

export function LoginForm({ next = '/dashboard' }: { next?: string }) {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Set once a code is on its way: how long until Resend unlocks, and a note when it was sent earlier.
  const [sent, setSent] = useState<{ wait: number; notice: string | null } | null>(null);

  const address = email.trim().toLowerCase();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!EMAIL_PATTERN.test(address)) return setError('Enter the email address you use for work.');
    setError(null);
    setBusy(true);
    const answer = await requestCode(address);
    setBusy(false);
    if (answer.ok) setSent({ wait: RESEND_SECONDS, notice: null });
    else if (answer.status === 429) setSent({ wait: answer.retryAfterSeconds ?? RESEND_SECONDS, notice: ALREADY_SENT });
    else setError(answer.message);
  }

  return (
    <AuthShell
      below={
        !sent && (
          <>
            <AuthSwitch question="New here?" href={authHref('/signup', next)} label="Create an account" />
            <p className="mt-3 text-center text-xs text-muted-foreground">
              Candidates don&rsquo;t need an account: open the link in your invite email instead.
            </p>
          </>
        )
      }
    >
      <AuthStep stepKey={sent ? 'code' : 'email'}>
        {sent ? (
          <CodeStep
            email={address}
            intro={
              <>
                If <span className="font-medium text-foreground">{address}</span> has an account, we sent it a 6-digit code.
              </>
            }
            submitLabel="Sign in"
            next={next}
            resend={() => requestCode(address)}
            onBack={() => setSent(null)}
            firstWait={sent.wait}
            firstNotice={sent.notice}
          />
        ) : (
          <>
            <h1 className="text-lg font-semibold tracking-tight">Sign in</h1>
            <p className="mt-1 text-sm text-muted-foreground">We&rsquo;ll email you a code. There&rsquo;s no password to remember.</p>

            <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
              <div className="space-y-1.5">
                <Label htmlFor="email">Work email</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  autoFocus
                  placeholder="you@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? 'login-error' : undefined}
                />
              </div>

              {error && (
                <p id="login-error" role="alert" className="text-sm text-danger">
                  {error}
                </p>
              )}

              <motion.div whileTap={{ scale: 0.98 }}>
                <Button type="submit" className="h-9 w-full" disabled={busy}>
                  {busy && <LoaderCircle className="animate-spin" />}
                  {busy ? 'Sending' : 'Send code'}
                </Button>
              </motion.div>
            </form>
          </>
        )}
      </AuthStep>
    </AuthShell>
  );
}

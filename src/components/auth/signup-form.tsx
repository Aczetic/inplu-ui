'use client';

// Sign-up: name, work email and company, then the 6-digit code we email (src/components/auth/code-step.tsx).
// The account exists from this step but can sign in only once the code is entered. An address that
// already has an account gets a sign-in code instead, and the page reads the same either way.
import { LoaderCircle } from 'lucide-react';
import { motion } from 'motion/react';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ALREADY_SENT, authHref, EMAIL_PATTERN, RESEND_SECONDS, safeNext, signUp } from '@/lib/auth';
import { AuthShell, AuthStep, AuthSwitch } from './auth-shell';
import { CodeStep } from './code-step';

type Field = 'name' | 'email' | 'company';

/** Reads ?next= from the URL. Must sit inside a Suspense boundary. */
export function SignupFromUrl() {
  const params = useSearchParams();
  return <SignupForm next={safeNext(params.get('next'))} />;
}

export function SignupForm({ next = '/dashboard' }: { next?: string }) {
  const [form, setForm] = useState<Record<Field, string>>({ name: '', email: '', company: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ field?: Field; message: string } | null>(null);
  const [sent, setSent] = useState<{ wait: number; notice: string | null } | null>(null);

  const details = { name: form.name.trim(), email: form.email.trim().toLowerCase(), company: form.company.trim() };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!details.name) return setError({ field: 'name', message: 'Enter your name.' });
    if (!EMAIL_PATTERN.test(details.email)) return setError({ field: 'email', message: 'Enter the email address you use for work.' });
    if (!details.company) return setError({ field: 'company', message: 'Enter your company’s name.' });
    setError(null);
    setBusy(true);
    const answer = await signUp(details);
    setBusy(false);
    if (answer.ok) setSent({ wait: RESEND_SECONDS, notice: null });
    else if (answer.status === 429) setSent({ wait: answer.retryAfterSeconds ?? RESEND_SECONDS, notice: ALREADY_SENT });
    else setError({ message: answer.message });
  }

  // One labelled input; marked invalid when the error is about it.
  const field = (id: Field, label: string, props: React.ComponentProps<typeof Input>) => (
    <div className="space-y-1.5">
      <Label htmlFor={`signup-${id}`}>{label}</Label>
      <Input
        id={`signup-${id}`}
        value={form[id]}
        onChange={(e) => setForm((f) => ({ ...f, [id]: e.target.value }))}
        aria-invalid={error?.field === id || undefined}
        aria-describedby={error?.field === id ? 'signup-error' : undefined}
        {...props}
      />
    </div>
  );

  return (
    <AuthShell below={!sent && <AuthSwitch question="Already have an account?" href={authHref('/login', next)} label="Sign in" />}>
      <AuthStep stepKey={sent ? 'code' : 'details'}>
        {sent ? (
          <CodeStep
            email={details.email}
            intro={
              <>
                We sent a code to <span className="font-medium text-foreground">{details.email}</span>. It can take a minute.
              </>
            }
            submitLabel="Create account"
            next={next}
            resend={() => signUp(details)}
            onBack={() => setSent(null)}
            firstWait={sent.wait}
            firstNotice={sent.notice}
          />
        ) : (
          <>
            <h1 className="text-lg font-semibold tracking-tight">Create an account</h1>
            <p className="mt-1 text-sm text-muted-foreground">For hiring teams. We&rsquo;ll email you a code to confirm your address.</p>

            <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
              {field('name', 'Your name', { autoComplete: 'name', autoFocus: true, placeholder: 'Ana Lima' })}
              {field('email', 'Work email', { type: 'email', autoComplete: 'email', placeholder: 'you@company.com' })}
              {field('company', 'Company', { autoComplete: 'organization', placeholder: 'Your company' })}

              {error && (
                <p id="signup-error" role="alert" className="text-sm text-danger">
                  {error.message}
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

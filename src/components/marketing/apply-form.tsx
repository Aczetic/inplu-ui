'use client';

// "Get my invite code": the email form for a campaign, shared by the careers-page link (/start?c=,
// campaign-start.tsx) and the downloads page (/start/claude-code?c=, start-flow.tsx). It calls
// api.applyToCampaign (live: /api/apply) and reads the answer the same way on both pages (eval-backend
// docs/ACCOUNTS.md "Already invited"):
// - a new code, or an email that already has one (a toast says which), moves on to Sent;
// - an email whose invite is used up (completed, expired or revoked) stays on the form: nothing was sent.
import { Loader2, MailCheck } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Reveal } from '@/components/marketing/reveal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api } from '@/lib/api';
import { ApiError } from '@/lib/mock/api';
import { alreadyInvitedText } from '@/lib/wording';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const TOO_MANY = 'Too many tries. Wait a few minutes.';

const statusOf = (err: unknown) => (err instanceof ApiError ? err.status : 0);

type ApplyFormProps = {
  campaignId: string;
  initial: string;
  help?: React.ReactNode; // under the field
  onSent: (email: string, again: boolean) => void; // again: the email already had an invite code
  onGone: () => void; // 404: no campaign with this id
  onClosed: () => void; // 409: the campaign is closed
};

export function ApplyForm({ campaignId, initial, help = 'We email you a code and a link to the downloads page.', onSent, onGone, onClosed }: ApplyFormProps) {
  const id = useId();
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [used, setUsed] = useState(false); // the email's invite is used up: nothing was sent
  const [sending, setSending] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const email = value.trim();
    if (!EMAIL_PATTERN.test(email)) {
      setError('Enter a valid email address, like you@example.com.');
      return;
    }
    setError(null);
    setUsed(false);
    setSending(true);
    try {
      const answer = await api.applyToCampaign(campaignId, email);
      if (answer.alreadyUsed) return setUsed(true);
      const again = alreadyInvitedText(answer);
      if (again) toast.success(again);
      onSent(email, Boolean(again));
    } catch (err) {
      const status = statusOf(err);
      if (status === 404) return onGone();
      if (status === 409) return onClosed();
      setError(
        status === 429
          ? TOO_MANY
          : status === 400
            ? 'That email address wasn’t accepted. Check it and try again.'
            : 'We couldn’t send your code right now. Try again in a minute.',
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="rounded-2xl border bg-card p-5 sm:p-6">
      <Label htmlFor={id} className="text-sm font-medium">
        Your email
      </Label>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <Input
          id={id}
          type="email"
          inputMode="email"
          autoComplete="email"
          spellCheck={false}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            if (error) setError(null);
            if (used) setUsed(false);
          }}
          placeholder="you@example.com"
          aria-invalid={Boolean(error)}
          aria-describedby={`${id}-help`}
          className="h-11 text-base"
        />
        <Button type="submit" size="lg" className="h-11 px-5" disabled={sending}>
          {sending && <Loader2 className="animate-spin" aria-hidden />}
          {sending ? 'Sending' : 'Get my invite code'}
        </Button>
      </div>
      {error ? (
        <p id={`${id}-help`} role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      ) : used ? (
        <p id={`${id}-help`} role="alert" className="mt-2 text-sm text-pretty">
          This email has already been used for this opening.{' '}
          <Link href="/status" className="underline underline-offset-4">
            Check your status
          </Link>{' '}
          with your code.
        </p>
      ) : (
        <p id={`${id}-help`} className="mt-2 text-sm text-pretty text-muted-foreground">
          {help}
        </p>
      )}
    </form>
  );
}

// After the form: where the code went. `children` says what to do with it on this page.
export function Sent({ email, again, onDifferent, children }: { email: string; again: boolean; onDifferent: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  // Move focus to the confirmation, so keyboard and screen-reader users land on it.
  useEffect(() => ref.current?.focus(), []);
  return (
    <Reveal>
      <div className="flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:flex-row sm:gap-5 sm:p-6">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-success/15 text-success">
          <MailCheck aria-hidden className="size-[18px]" />
        </span>
        <div className="min-w-0">
          <h2 ref={ref} tabIndex={-1} className="font-medium text-pretty outline-none">
            {again ? (
              <>
                Check your inbox at <span className="break-all">{email}</span> for your invite code.
              </>
            ) : (
              <>
                Check your inbox: we sent your invite code to <span className="break-all">{email}</span>. It can take a minute.
              </>
            )}
          </h2>
          <p className="mt-1.5 text-[15px] text-pretty text-muted-foreground">{children}</p>
          <button type="button" onClick={onDifferent} className="mt-3 text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground">
            Use a different email
          </button>
        </div>
      </div>
    </Reveal>
  );
}

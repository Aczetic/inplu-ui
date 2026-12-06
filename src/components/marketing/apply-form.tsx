'use client';

// "Get my invite code": the name and email form for a campaign, shared by the careers-page link (/start?c=,
// campaign-start.tsx) and the downloads page (/start/claude-code?c=, start-flow.tsx). Both fields are required
// (eval-backend docs/ACCOUNTS.md "Round 2, phase 1"). It calls api.applyToCampaign (live: /api/apply) and reads
// the answer the same way on both pages (docs/ACCOUNTS.md "Already invited"):
// - a new code, or an email that already has one (a toast says which), moves on to Sent;
// - an email whose invite is used up (completed, expired or revoked) stays on the form: nothing was sent;
// - a 409 means the campaign takes no new candidates; the page says why from its reason (closed, expired or full;
//   docs/ACCOUNTS.md "Round 2, phase 2").
import { Loader2, MailCheck } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Reveal } from '@/components/marketing/reveal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { checkPersonName } from '@/lib/account';
import { api } from '@/lib/api';
import { ApiError } from '@/lib/mock/api';
import type { ClosedReason } from '@/lib/types';
import { alreadyInvitedText } from '@/lib/wording';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const TOO_MANY = 'Too many tries. Wait a few minutes.';

const statusOf = (err: unknown) => (err instanceof ApiError ? err.status : 0);

export type Applicant = { name: string; email: string };

type ApplyFormProps = {
  campaignId: string;
  initial: Applicant;
  help?: React.ReactNode; // under the fields
  onSent: (applicant: Applicant, again: boolean) => void; // again: the email already had an invite code
  onGone: () => void; // 404: no campaign with this id
  onClosed: (reason: ClosedReason) => void; // 409: the campaign takes no new candidates, and why
};

export function ApplyForm({ campaignId, initial, help = 'We email you a code and a link to the downloads page.', onSent, onGone, onClosed }: ApplyFormProps) {
  const id = useId();
  const [name, setName] = useState(initial.name);
  const [email, setEmail] = useState(initial.email);
  // The message under the form, and which field it is about (for aria-invalid).
  const [error, setError] = useState<{ field: 'name' | 'email' | null; text: string } | null>(null);
  const [used, setUsed] = useState(false); // the email's invite is used up: nothing was sent
  const [sending, setSending] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const applicant = { name: name.trim(), email: email.trim() };
    const nameProblem = checkPersonName(applicant.name);
    if (nameProblem) {
      setError({ field: 'name', text: nameProblem });
      document.getElementById(`${id}-name`)?.focus();
      return;
    }
    if (!EMAIL_PATTERN.test(applicant.email)) {
      setError({ field: 'email', text: 'Enter a valid email address, like you@example.com.' });
      document.getElementById(`${id}-email`)?.focus();
      return;
    }
    setError(null);
    setUsed(false);
    setSending(true);
    try {
      const answer = await api.applyToCampaign(campaignId, applicant);
      if (answer.alreadyUsed) return setUsed(true);
      const again = alreadyInvitedText(answer);
      if (again) toast.success(again);
      onSent(applicant, Boolean(again));
    } catch (err) {
      const status = statusOf(err);
      if (status === 404) return onGone();
      if (status === 409) return onClosed((err instanceof ApiError && err.reason) || 'closed');
      setError({
        field: null,
        text:
          status === 429
            ? TOO_MANY
            : status === 400
              ? 'Your name or email address wasn’t accepted. Check them and try again.'
              : 'We couldn’t send your code right now. Try again in a minute.',
      });
    } finally {
      setSending(false);
    }
  }

  // Typing in either field clears the message about the last try.
  const edited = () => {
    if (error) setError(null);
    if (used) setUsed(false);
  };

  return (
    <form onSubmit={submit} noValidate className="rounded-2xl border bg-card p-5 sm:p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="min-w-0 space-y-2">
          <Label htmlFor={`${id}-name`} className="text-sm font-medium">
            Your name
          </Label>
          <Input
            id={`${id}-name`}
            autoComplete="name"
            value={name}
            maxLength={100}
            onChange={(e) => {
              setName(e.target.value);
              edited();
            }}
            placeholder="First and last name"
            aria-invalid={error?.field === 'name'}
            aria-describedby={`${id}-help`}
            className="h-11 text-base"
          />
        </div>
        <div className="min-w-0 space-y-2">
          <Label htmlFor={`${id}-email`} className="text-sm font-medium">
            Your email
          </Label>
          <Input
            id={`${id}-email`}
            type="email"
            inputMode="email"
            autoComplete="email"
            spellCheck={false}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              edited();
            }}
            placeholder="you@example.com"
            aria-invalid={error?.field === 'email'}
            aria-describedby={`${id}-help`}
            className="h-11 text-base"
          />
        </div>
      </div>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        {error ? (
          <p id={`${id}-help`} role="alert" className="text-sm text-danger sm:pt-2.5">
            {error.text}
          </p>
        ) : used ? (
          <p id={`${id}-help`} role="alert" className="text-sm text-pretty sm:pt-2.5">
            This email has already been used for this opening.{' '}
            <Link href="/status" className="underline underline-offset-4">
              Check your status
            </Link>{' '}
            with your code.
          </p>
        ) : (
          <p id={`${id}-help`} className="text-sm text-pretty text-muted-foreground sm:pt-2.5">
            {help}
          </p>
        )}
        <Button type="submit" size="lg" className="h-11 shrink-0 px-5" disabled={sending}>
          {sending && <Loader2 className="animate-spin" aria-hidden />}
          {sending ? 'Sending' : 'Get my invite code'}
        </Button>
      </div>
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

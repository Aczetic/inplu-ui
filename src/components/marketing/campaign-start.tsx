'use client';

// The careers-page link (/start?c=<campaign id>): the campaign's company, role and text, then an email form.
// The backend emails the candidate their invite code, with a link to /start/claude-code?code=… (eval-backend
// docs/ACCOUNTS.md, "Candidate invite emails and the careers-page link"). Everything shown comes from
// api.getPublicCampaign (our data, never the URL); the form calls api.applyToCampaign and says the email is
// on its way only once the backend has answered. With live data both go through /api/campaign and /api/apply.
import { Loader2, Lock, MailCheck, RotateCw, SearchX } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { PlatformPicker } from '@/components/marketing/platform-picker';
import { Reveal } from '@/components/marketing/reveal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { ApiError } from '@/lib/mock/api';
import type { PublicCampaign } from '@/lib/types';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TOO_MANY = 'Too many tries. Wait a few minutes.';

type Load = { kind: 'loading' } | { kind: 'found'; campaign: PublicCampaign } | { kind: 'missing' } | { kind: 'error'; message: string };

const statusOf = (err: unknown) => (err instanceof ApiError ? err.status : 0);

export function CampaignStart({ campaignId }: { campaignId: string }) {
  const [load, setLoad] = useState<Load>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0); // bumped by "Try again"

  useEffect(() => {
    let live = true;
    api
      .getPublicCampaign(campaignId)
      .then((campaign) => live && setLoad(campaign ? { kind: 'found', campaign } : { kind: 'missing' }))
      .catch((err) => {
        if (!live) return;
        setLoad({ kind: 'error', message: statusOf(err) === 429 ? TOO_MANY : 'We couldn’t load this opening. Check your connection and try again.' });
      });
    return () => {
      live = false;
    };
  }, [campaignId, attempt]);

  if (load.kind === 'loading') {
    return (
      <div aria-busy="true" aria-label="Loading the opening">
        <Skeleton className="mt-4 h-11 w-4/5 sm:h-14" />
        <Skeleton className="mt-6 h-5 w-full" />
        <Skeleton className="mt-2 h-5 w-2/3" />
        <Skeleton className="mt-12 h-36 w-full rounded-2xl" />
      </div>
    );
  }

  if (load.kind === 'missing') {
    return (
      <Notice
        icon={SearchX}
        title="This link doesn’t work."
        body="Check with the company that shared it."
        footer={
          <>
            Already have an invite code?{' '}
            <Link href="/start" className="text-foreground underline underline-offset-4">
              Go to the downloads page
            </Link>
            .
          </>
        }
      />
    );
  }

  if (load.kind === 'error') {
    return (
      <Notice
        icon={RotateCw}
        title="This opening didn’t load."
        body={load.message}
        footer={
          <Button
            variant="outline"
            onClick={() => {
              setLoad({ kind: 'loading' });
              setAttempt((n) => n + 1);
            }}
          >
            Try again
          </Button>
        }
      />
    );
  }

  return <Opening campaignId={campaignId} campaign={load.campaign} onGone={() => setLoad({ kind: 'missing' })} onClosed={() => setLoad({ kind: 'found', campaign: { ...load.campaign, open: false } })} />;
}

function Opening({ campaignId, campaign, onGone, onClosed }: { campaignId: string; campaign: PublicCampaign; onGone: () => void; onClosed: () => void }) {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [lastEmail, setLastEmail] = useState('');
  const heading = campaign.company ? `${campaign.role} at ${campaign.company}` : campaign.role;

  return (
    <>
      <Reveal>
        <h1 className="mt-3 text-4xl font-semibold tracking-[-0.03em] text-balance break-words sm:text-5xl">{heading}</h1>
        {campaign.candidateText && <p className="mt-5 text-lg whitespace-pre-line text-pretty text-muted-foreground">{campaign.candidateText}</p>}
        <p className="mt-4 text-[15px] text-pretty text-muted-foreground">
          You’ll share a few of your past coding-agent sessions. {campaign.company ?? 'The hiring team'} sees an analysis of how you work, not your prompts.
        </p>
      </Reveal>

      <div className="mt-10" aria-live="polite">
        {!campaign.open ? (
          <Reveal>
            <div className="flex gap-4 rounded-2xl border bg-card p-5 sm:p-6">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground">
                <Lock aria-hidden className="size-[18px]" />
              </span>
              <div className="min-w-0">
                <h2 className="font-medium">This opening isn’t taking new candidates.</h2>
                <p className="mt-1 text-[15px] text-pretty text-muted-foreground">
                  Already have an invite code?{' '}
                  <Link href="/start" className="text-foreground underline underline-offset-4">
                    Go to the downloads page
                  </Link>
                  .
                </p>
              </div>
            </div>
          </Reveal>
        ) : sentTo ? (
          <Sent email={sentTo} onDifferent={() => setSentTo(null)} />
        ) : (
          <ApplyForm
            campaignId={campaignId}
            initial={lastEmail}
            onSent={(email) => {
              setLastEmail(email);
              setSentTo(email);
            }}
            onGone={onGone}
            onClosed={onClosed}
          />
        )}
      </div>

      {campaign.open && sentTo && <PlatformPicker className="mt-12" />}
    </>
  );
}

function ApplyForm({
  campaignId,
  initial,
  onSent,
  onGone,
  onClosed,
}: {
  campaignId: string;
  initial: string;
  onSent: (email: string) => void;
  onGone: () => void;
  onClosed: () => void;
}) {
  const id = useId();
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const email = value.trim();
    if (!EMAIL_PATTERN.test(email)) {
      setError('Enter a valid email address, like you@example.com.');
      return;
    }
    setError(null);
    setSending(true);
    try {
      await api.applyToCampaign(campaignId, email);
      onSent(email);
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
    <Reveal>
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
            }}
            placeholder="you@example.com"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${id}-error` : `${id}-help`}
            className="h-11 text-base"
          />
          <Button type="submit" size="lg" className="h-11 px-5" disabled={sending}>
            {sending && <Loader2 className="animate-spin" aria-hidden />}
            {sending ? 'Sending' : 'Get my invite code'}
          </Button>
        </div>
        {error ? (
          <p id={`${id}-error`} role="alert" className="mt-2 text-sm text-danger">
            {error}
          </p>
        ) : (
          <p id={`${id}-help`} className="mt-2 text-sm text-muted-foreground">
            We email you a code and a link to the downloads page.
          </p>
        )}
      </form>
      <p className="mt-4 text-sm text-pretty text-muted-foreground">
        Already have your code?{' '}
        <Link href="/start" className="text-foreground underline underline-offset-4">
          Go to the downloads page
        </Link>
        .
      </p>
    </Reveal>
  );
}

function Sent({ email, onDifferent }: { email: string; onDifferent: () => void }) {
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
            Check your inbox: we sent your invite code to <span className="break-all">{email}</span>. It can take a minute.
          </h2>
          <p className="mt-1.5 text-[15px] text-pretty text-muted-foreground">
            The email has a link that opens your downloads page with the code filled in. Or choose your tool below and paste the code there.
          </p>
          <button type="button" onClick={onDifferent} className="mt-3 text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground">
            Use a different email
          </button>
        </div>
      </div>
    </Reveal>
  );
}

function Notice({
  icon: Icon,
  title,
  body,
  footer,
}: {
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  title: string;
  body: string;
  footer: React.ReactNode;
}) {
  return (
    <Reveal>
      <h1 className="mt-3 text-4xl font-semibold tracking-[-0.03em] text-balance sm:text-5xl">{title}</h1>
      <div className="mt-8 flex gap-4 rounded-2xl border bg-card p-5 sm:p-6">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground">
          <Icon aria-hidden className="size-[18px]" />
        </span>
        <div className="min-w-0">
          <p className="text-[15px] text-pretty">{body}</p>
          <div className="mt-3 text-sm text-muted-foreground">{footer}</div>
        </div>
      </div>
    </Reveal>
  );
}

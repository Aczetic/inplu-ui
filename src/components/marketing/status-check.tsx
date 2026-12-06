'use client';

// The candidate's status check (/status): an invite code field, prefilled from ?code= (normalized like the
// downloads page), then one result card for where the application stands. The answer comes from
// api.getCandidateStatus (GET /v0/invites/:code/status, through /api/status with live data): the role, the
// hiring company and a state. Never scores, the report or names.
import { ArrowRight, CircleCheck, CircleSlash, Clock, Hourglass, Loader2, MailQuestion, SearchX, Upload } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useId, useState } from 'react';
import { cn } from '@/lib/utils';
import { INVITE_CODE_PLACEHOLDER, normalizeInviteCode } from '@/components/marketing/invite-code';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import type { CandidateStatus } from '@/lib/types';

type Result = { kind: 'found'; code: string; status: CandidateStatus } | { kind: 'unknown'; code: string } | { kind: 'error'; code: string; message: string };

const BAD_CODE = 'That isn’t a valid code. It looks like INV-7KQ2-M9XH.';

async function lookUp(code: string): Promise<Result> {
  try {
    const status = await api.getCandidateStatus(code);
    return status ? { kind: 'found', code, status } : { kind: 'unknown', code };
  } catch (err) {
    return { kind: 'error', code, message: err instanceof Error && err.message ? err.message : 'We couldn’t check right now. Try again in a minute.' };
  }
}

/** Reads the code from the URL. Must sit inside a Suspense boundary. */
export function StatusCheckFromUrl() {
  const raw = useSearchParams().get('code');
  // key: a different code in the URL starts fresh.
  return <StatusCheck key={raw ?? ''} urlCode={raw} />;
}

/** Shown in the static shell before the URL is read. */
export function StatusCheckFallback() {
  return <StatusCheck urlCode={null} pending />;
}

function StatusCheck({ urlCode, pending = false }: { urlCode: string | null; pending?: boolean }) {
  const id = useId();
  const fromUrl = pending ? null : normalizeInviteCode(urlCode);
  const [value, setValue] = useState(fromUrl ?? urlCode ?? '');
  const [error, setError] = useState<string | null>(urlCode && !fromUrl ? 'The code in your link doesn’t look right. Check it and try again.' : null);
  const [checking, setChecking] = useState(Boolean(fromUrl));
  const [result, setResult] = useState<Result | null>(null);

  // A valid code in the link: check it straight away.
  useEffect(() => {
    if (!fromUrl) return;
    let live = true;
    lookUp(fromUrl).then((next) => {
      if (!live) return;
      setResult(next);
      setChecking(false);
    });
    return () => {
      live = false;
    };
  }, [fromUrl]);

  async function check(event?: React.FormEvent) {
    event?.preventDefault();
    const code = normalizeInviteCode(value);
    if (!code) {
      setError(BAD_CODE);
      setResult(null);
      return;
    }
    setError(null);
    setValue(code);
    setChecking(true);
    // Keep the code in the address bar so a reload checks it again.
    const url = new URL(window.location.href);
    url.searchParams.set('code', code);
    window.history.replaceState(window.history.state, '', url);
    setResult(await lookUp(code));
    setChecking(false);
  }

  return (
    <div className="space-y-6">
      <form onSubmit={check} noValidate className="rounded-2xl border bg-card p-5">
        <Label htmlFor={id} className="text-sm text-muted-foreground">
          Your invite code
        </Label>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <Input
            id={id}
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              if (error) setError(null);
            }}
            placeholder={INVITE_CODE_PLACEHOLDER}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            disabled={pending}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${id}-error` : undefined}
            className="h-11 font-mono text-base tracking-[0.06em] uppercase placeholder:normal-case"
          />
          <Button type="submit" size="lg" className="h-11 px-5" disabled={pending || checking}>
            {checking && <Loader2 className="animate-spin" aria-hidden />}
            {checking ? 'Checking' : 'Check status'}
          </Button>
        </div>
        {error && (
          <p id={`${id}-error`} role="alert" className="mt-2 text-sm text-danger">
            {error}
          </p>
        )}
      </form>

      <div aria-live="polite">
        {checking ? (
          <Skeleton className="h-44 w-full rounded-2xl" />
        ) : result ? (
          <ResultCard result={result} onRetry={() => check()} />
        ) : null}
      </div>
    </div>
  );
}

/* ---------- Result cards ---------- */

type Card = {
  label: string; // the state in two or three words, so it never depends on the icon's colour
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  tone: 'success' | 'info' | 'neutral' | 'warning';
  title: string;
  body: string;
  action?: React.ReactNode;
};

const TONE: Record<Card['tone'], string> = {
  success: 'bg-success/15 text-success',
  info: 'bg-info/15 text-info',
  warning: 'bg-warning/15 text-warning',
  neutral: 'bg-muted text-muted-foreground',
};

function cardFor(result: Result, onRetry: () => void): Card {
  if (result.kind === 'unknown') {
    return {
      label: 'Not found',
      icon: SearchX,
      tone: 'neutral',
      title: 'We couldn’t find that code',
      body: 'Check it against your invite email. If it’s right, the invite may have been removed some time after the hiring process ended.',
    };
  }
  if (result.kind === 'error') {
    return {
      label: 'Not checked',
      icon: MailQuestion,
      tone: 'warning',
      title: 'We couldn’t check right now',
      body: result.message,
      action: (
        <Button variant="outline" onClick={onRetry}>
          Try again
        </Button>
      ),
    };
  }

  const { role, company, state } = result.status;
  const team = company ?? 'The hiring team';
  const forRole = role ? ` for the ${role} role` : '';
  switch (state) {
    case 'not_started':
      return {
        label: 'Not submitted yet',
        icon: Upload,
        tone: 'info',
        title: 'You haven’t submitted your sessions yet',
        body: `${team} is waiting for your sessions${forRole}. Install the plugin, choose the sessions you want to share, then submit.`,
        action: (
          <Button asChild>
            <Link href={`/start?code=${encodeURIComponent(result.code)}`}>
              Go to the downloads page
              <ArrowRight data-icon="inline-end" aria-hidden />
            </Link>
          </Button>
        ),
      };
    case 'in_review':
      return {
        label: 'In review',
        icon: Hourglass,
        tone: 'info',
        title: 'Your sessions are with the hiring team',
        body: `You submitted your sessions${forRole}, and ${company ?? 'the hiring team'} is looking at them. When they decide, you’ll get an email and this page will show it.`,
      };
    case 'accepted':
      return {
        label: 'Moving forward',
        icon: CircleCheck,
        tone: 'success',
        title: `Good news from ${company ?? 'the hiring team'}`,
        body: `They’d like to move forward with you${forRole}. They’ll contact you about next steps.`,
      };
    case 'not_selected':
      return {
        label: 'Not selected',
        icon: CircleSlash,
        tone: 'neutral',
        title: 'An update on your application',
        body: `Thank you for sharing your work. ${team} won’t be moving forward with you${forRole} this time.`,
      };
    case 'expired':
      return {
        label: 'Expired',
        icon: Clock,
        tone: 'warning',
        title: 'This invite has expired',
        body: 'The code can’t be used any more. If you’d still like to apply, ask the hiring team for a new invite.',
      };
    case 'revoked':
      return {
        label: 'No longer active',
        icon: CircleSlash,
        tone: 'neutral',
        title: 'This invite is no longer active',
        body: 'The hiring team closed this invite, so the code can’t be used. If you think this is a mistake, contact them.',
      };
  }
}

function ResultCard({ result, onRetry }: { result: Result; onRetry: () => void }) {
  const card = cardFor(result, onRetry);
  const status = result.kind === 'found' ? result.status : null;
  const Icon = card.icon;
  // Who it's with, after the code: "Acme · Backend Engineer".
  const withWhom = [status?.company, status?.role].filter(Boolean).join(' · ');
  return (
    <section aria-labelledby="status-result" className="rounded-2xl border bg-card p-5 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:gap-5">
        <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl', TONE[card.tone])}>
          <Icon aria-hidden className="size-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
            <span className="rounded-[5px] border px-1.5 py-0.5 text-xs font-medium text-foreground">{card.label}</span>
            <span className="font-mono text-xs">{result.code}</span>
            {withWhom && <span className="min-w-0 break-words">{withWhom}</span>}
          </p>
          <h2 id="status-result" className="mt-2 text-xl font-semibold tracking-tight text-balance">
            {card.title}
          </h2>
          <p className="mt-2 text-[15px] leading-relaxed text-pretty text-muted-foreground">{card.body}</p>
          {card.action && <div className="mt-4">{card.action}</div>}
        </div>
      </div>
    </section>
  );
}

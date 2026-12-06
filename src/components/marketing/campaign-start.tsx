'use client';

// The careers-page link (/start?c=<campaign id>): the campaign's company, role and text, then an email form.
// The backend emails the candidate their invite code, with a link to /start/claude-code?code=… (eval-backend
// docs/ACCOUNTS.md, "Candidate invite emails and the careers-page link"). Everything shown comes from
// api.getPublicCampaign (our data, never the URL); the form (apply-form.tsx) calls api.applyToCampaign and
// says the email is on its way only once the backend has answered. With live data both go through
// /api/campaign and /api/apply. The tool picker shown after that links to /start/claude-code?c=<id>
// (CodeLink carries ?c=), where the same form is offered again. A campaign that takes no new candidates says why,
// from the lookup's reason or the apply answer's (closed, expired or full: CANDIDATE_CLOSED_TEXT in wording.ts).
import { Lock, RotateCw, SearchX } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ApplyForm, Sent, TOO_MANY, type Applicant } from '@/components/marketing/apply-form';
import { PlatformPicker } from '@/components/marketing/platform-picker';
import { Reveal } from '@/components/marketing/reveal';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { ApiError } from '@/lib/mock/api';
import type { PublicCampaign } from '@/lib/types';
import { CANDIDATE_CLOSED_TEXT } from '@/lib/wording';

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

  return <Opening campaignId={campaignId} campaign={load.campaign} onGone={() => setLoad({ kind: 'missing' })} onClosed={(reason) => setLoad({ kind: 'found', campaign: { ...load.campaign, open: false, reason } })} />;
}

function Opening({
  campaignId,
  campaign,
  onGone,
  onClosed,
}: {
  campaignId: string;
  campaign: PublicCampaign;
  onGone: () => void;
  onClosed: (reason: NonNullable<PublicCampaign['reason']>) => void;
}) {
  const [sent, setSent] = useState<{ email: string; again: boolean } | null>(null);
  const [last, setLast] = useState<Applicant>({ name: '', email: '' }); // kept for "Use a different email"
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
                <h2 className="font-medium">{CANDIDATE_CLOSED_TEXT[campaign.reason ?? 'closed']}</h2>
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
        ) : sent ? (
          <Sent email={sent.email} again={sent.again} onDifferent={() => setSent(null)}>
            The email has a link that opens your downloads page with the code filled in. Or choose your tool below and paste the code there.
          </Sent>
        ) : (
          <Reveal>
            <ApplyForm
              campaignId={campaignId}
              initial={last}
              onSent={(applicant, again) => {
                setLast(applicant);
                setSent({ email: applicant.email, again });
              }}
              onGone={onGone}
              onClosed={onClosed}
            />
            <p className="mt-4 text-sm text-pretty text-muted-foreground">
              Already have your code?{' '}
              <Link href="/start" className="text-foreground underline underline-offset-4">
                Go to the downloads page
              </Link>
              .
            </p>
          </Reveal>
        )}
      </div>

      {campaign.open && sent && <PlatformPicker className="mt-12" />}
    </>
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

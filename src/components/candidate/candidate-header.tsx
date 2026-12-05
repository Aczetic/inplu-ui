'use client';

// Name, contact, invite code, stage, the six-step progress and the actions.
import { useState } from 'react';
import Link from 'next/link';
import { cn } from 'cn';
import { ArrowLeft, Ban, Check, Copy, Loader2, Mail } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { StageBadge, TONE_DOT } from '@/components/dashboard/status';
import { api } from '@/lib/api';
import { STAGE_STEPS, type Stage } from '@/lib/stage';
import { PRESS, type CandidateData } from './shared';

const errorMessage = (err: unknown) => (err instanceof Error ? err.message : 'Something went wrong. Try again.');

export function CandidateHeader({ data, stage, name, onChanged }: { data: CandidateData; stage: Stage; name: string; onChanged: () => void }) {
  const { invite, campaign } = data;
  const [busy, setBusy] = useState<null | 'resend' | 'revoke'>(null);
  const [revokeOpen, setRevokeOpen] = useState(false);

  const closed = invite.status === 'completed' || invite.status === 'revoked' || stage.key === 'expired';
  const canRevoke = invite.status !== 'completed' && !stage.ended;
  // Retry lives in the report panel, next to the reason it failed or is stuck.

  async function run(kind: 'resend' | 'revoke') {
    setBusy(kind);
    try {
      if (kind === 'resend') {
        await api.resendInvite(invite.id);
        toast.success(`Invite sent again to ${invite.candidateEmail}`);
      } else {
        await api.revokeInvite(invite.id);
        setRevokeOpen(false);
        toast.success('Invite revoked. The plugin will refuse new uploads for this code.');
      }
      onChanged();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <header className="space-y-5">
      <Link
        href="/dashboard/candidates"
        className="inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" aria-hidden />
        Candidates
      </Link>

      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-xl font-semibold tracking-tight">{name}</h1>
            <StageBadge stage={stage} />
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
            <a href={`mailto:${invite.candidateEmail}`} className="truncate hover:text-foreground">
              {invite.candidateEmail}
            </a>
            <span aria-hidden>·</span>
            <span>{invite.role}</span>
            {campaign && (
              <>
                <span aria-hidden>·</span>
                <Link href={`/dashboard/campaigns/${campaign.id}`} className="truncate underline decoration-muted-foreground/40 underline-offset-4 hover:text-foreground hover:decoration-foreground">
                  <span className="sr-only">Campaign: </span>
                  {campaign.name}
                </Link>
              </>
            )}
            <span aria-hidden>·</span>
            <CopyCode code={invite.code} />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!closed && (
            <Button size="sm" variant="outline" className={PRESS} onClick={() => run('resend')} disabled={busy !== null}>
              {busy === 'resend' ? <Loader2 className="animate-spin" aria-hidden /> : <Mail aria-hidden />}
              Resend invite
            </Button>
          )}
          {canRevoke && (
            <Dialog open={revokeOpen} onOpenChange={setRevokeOpen}>
              <DialogTrigger asChild>
                <Button size="sm" variant="outline" className={cn(PRESS, 'text-danger hover:text-danger')} disabled={busy !== null}>
                  <Ban aria-hidden />
                  Revoke
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Revoke this invite?</DialogTitle>
                  <DialogDescription>
                    {name} won&apos;t be able to share or submit sessions with code {invite.code}. Sessions already shared stay
                    stored. This can&apos;t be undone; send a new invite if you change your mind.
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <DialogClose asChild>
                    <Button variant="outline" className={PRESS}>
                      Cancel
                    </Button>
                  </DialogClose>
                  <Button variant="destructive" className={PRESS} onClick={() => run('revoke')} disabled={busy === 'revoke'}>
                    {busy === 'revoke' && <Loader2 className="animate-spin" aria-hidden />}
                    Revoke invite
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>

      <StepIndicator stage={stage} />
    </header>
  );
}

function CopyCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      toast.success('Invite code copied');
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Couldn't copy. Select the code and copy it by hand.");
    }
  }
  return (
    <span className="inline-flex items-center gap-1">
      <code className="font-mono text-xs text-foreground">{code}</code>
      <Button variant="ghost" size="icon-xs" className={PRESS} onClick={copy} aria-label={copied ? 'Copied' : 'Copy invite code'}>
        {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
      </Button>
    </span>
  );
}

// Six steps: a bar each, labelled on wider screens; on a phone only the current step is named.
function StepIndicator({ stage }: { stage: Stage }) {
  // Completed steps are coloured only for good news (ready) or work in progress; a failure or an
  // early stop marks just the step where it happened.
  const fill = stage.tone === 'green' || stage.tone === 'blue' ? TONE_DOT[stage.tone] : 'bg-foreground/80';
  const current = STAGE_STEPS[Math.min(stage.reached, STAGE_STEPS.length) - 1];
  let caption = `Step ${stage.reached} of ${STAGE_STEPS.length}: ${current}`;
  if (stage.failed) caption = `Stopped at step ${stage.reached + 1}: the report failed`;
  if (stage.active) caption = `Step ${stage.reached} of ${STAGE_STEPS.length}: report in progress`;
  if (stage.ended) caption = `${stage.label} after step ${stage.reached}: ${current}`;

  return (
    <div role="group" aria-label={`Progress. ${caption}`}>
      <ol className="grid grid-cols-6 gap-1">
        {STAGE_STEPS.map((step, i) => {
          const done = i < stage.reached;
          const failedHere = stage.failed && i === stage.reached;
          const activeHere = stage.active && i === stage.reached;
          return (
            <li key={step} className="min-w-0" aria-current={i === stage.reached - 1 ? 'step' : undefined}>
              <span
                className={cn(
                  'block h-1 rounded-full transition-colors',
                  done ? fill : 'bg-muted',
                  done && stage.ended && 'opacity-40',
                  failedHere && 'bg-danger',
                  activeHere && 'animate-pulse bg-info/50',
                )}
              />
              <span
                className={cn(
                  'mt-1.5 hidden truncate text-[11px] sm:block',
                  done ? 'text-foreground/80' : 'text-muted-foreground',
                  failedHere && 'text-danger',
                )}
              >
                {step}
                {failedHere && ' (failed)'}
                <span className="sr-only">{done ? ', done' : ', not yet'}</span>
              </span>
            </li>
          );
        })}
      </ol>
      <p className="mt-1.5 text-xs text-muted-foreground sm:hidden">{caption}</p>
    </div>
  );
}

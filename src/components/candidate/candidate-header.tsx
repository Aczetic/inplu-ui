'use client';

// Name, contact, invite code, stage, the six-step progress and the actions. Once the candidate has
// submitted, an editor or above in the campaign can make the final decision (Move forward or Not selected);
// the backend emails the candidate when there's an address (eval-backend docs/ACCOUNTS.md, "Candidate
// decisions"). Viewers see the decision but none of the actions ("Team roles"; src/lib/account.ts).
// Resend invite emails the code again (POST /admin/invites/:id/resend) while the invite is open and has an
// address; the toast says so only after the backend answers. The campaign's owner can also delete the
// candidate for good (DELETE /admin/invites/:id, delete-dialogs.tsx), then go back to the candidates list.
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { cn } from 'cn';
import { ArrowLeft, Ban, Check, Copy, Loader2, Mail, ThumbsUp, Trash2, X } from 'lucide-react';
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
import { DeleteCandidateDialog } from '@/components/dashboard/delete-dialogs';
import { DecisionBadge, StageBadge, TONE_DOT } from '@/components/dashboard/status';
import { useResendWait } from '@/components/dashboard/use-resend-wait';
import { canDeleteInvite, canEditInvite } from '@/lib/account';
import { api } from '@/lib/api';
import { formatCountdown } from '@/lib/auth';
import { STAGE_STEPS, type Stage } from '@/lib/stage';
import type { Decision, InviteDetail } from '@/lib/types';
import { PRESS, type CandidateData } from './shared';

const errorMessage = (err: unknown) => (err instanceof Error ? err.message : 'Something went wrong. Try again.');

export function CandidateHeader({ data, stage, name, onChanged }: { data: CandidateData; stage: Stage; name: string; onChanged: () => void }) {
  const { invite, campaign } = data;
  const [busy, setBusy] = useState<null | 'resend' | 'revoke'>(null);
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const router = useRouter();

  const closed = invite.status === 'completed' || invite.status === 'revoked' || stage.key === 'expired';
  const canRevoke = invite.status !== 'completed' && !stage.ended;
  const resendWait = useResendWait(invite.lastEmailedAt); // the invite email goes out at most once per 2 minutes
  const canEdit = canEditInvite(invite.campaignId, campaign ? [campaign] : []);
  const canDelete = canDeleteInvite(invite.campaignId, campaign ? [campaign] : []);
  // Retry lives in the report panel, next to the reason it failed or is stuck.

  async function run(kind: 'resend' | 'revoke') {
    setBusy(kind);
    try {
      if (kind === 'resend') {
        await api.resendInvite(invite.id);
        toast.success(`Invite email sent again to ${invite.candidateEmail}`);
        onChanged();
      } else {
        await api.revokeInvite(invite.id);
        setRevokeOpen(false);
        toast.success('Invite revoked. The plugin will refuse new uploads for this code.');
        onChanged();
      }
    } catch (err) {
      toast.error(errorMessage(err));
      if (kind === 'resend') onChanged(); // e.g. a 429: reload lastEmailedAt so the countdown shows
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
          {invite.status === 'completed' &&
            (canEdit ? (
              <DecisionControls invite={invite} name={name} onChanged={onChanged} />
            ) : (
              invite.decision && <DecisionBadge decision={invite.decision} decidedAt={invite.decidedAt} withDate />
            ))}
          {canEdit && !closed && invite.candidateEmail && (
            <Button size="sm" variant="outline" className={PRESS} onClick={() => run('resend')} disabled={busy !== null || resendWait > 0}>
              {busy === 'resend' ? <Loader2 className="animate-spin" aria-hidden /> : <Mail aria-hidden />}
              {resendWait > 0 ? `Resend in ${formatCountdown(resendWait)}` : 'Resend invite'}
            </Button>
          )}
          {canEdit && canRevoke && (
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
          {canDelete && (
            <>
              <Button size="sm" variant="destructive" className={PRESS} onClick={() => setDeleteOpen(true)} disabled={busy !== null}>
                <Trash2 aria-hidden />
                Delete
              </Button>
              <DeleteCandidateDialog
                invite={invite}
                name={name}
                open={deleteOpen}
                onOpenChange={setDeleteOpen}
                onDeleted={() => router.push('/dashboard/candidates')}
              />
            </>
          )}
        </div>
      </div>

      <StepIndicator stage={stage} />
    </header>
  );
}

// Before a decision: the two buttons and their confirm dialog. After: the decision, its date and, when this
// page made it, whether the candidate was emailed (the backend only says so in the decision's answer).
function DecisionControls({ invite, name, onChanged }: { invite: InviteDetail; name: string; onChanged: () => void }) {
  const [confirm, setConfirm] = useState<Decision | null>(null);
  const [busy, setBusy] = useState(false);
  // What this page just decided, shown until the reloaded invite carries it.
  const [made, setMade] = useState<{ decision: Decision; decidedAt: string; emailed: boolean } | null>(null);
  const decision = invite.decision ?? made?.decision ?? null;
  const decidedAt = invite.decidedAt ?? made?.decidedAt ?? null;
  const email = invite.candidateEmail;

  async function decide(choice: Decision) {
    setBusy(true);
    try {
      const answer = await api.decideInvite(invite.id, choice);
      setMade({ decision: answer.decision, decidedAt: answer.decidedAt, emailed: answer.emailed });
      setConfirm(null);
      toast.success(answer.decision === 'accepted' ? `${name} is moving forward` : `${name} marked as not selected`, {
        description: answer.emailed ? `Email sent to ${email}.` : 'Not emailed.',
      });
      onChanged();
    } catch (err) {
      toast.error(errorMessage(err));
      onChanged(); // e.g. a colleague decided first: show their decision
    } finally {
      setBusy(false);
    }
  }

  if (decision) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <DecisionBadge decision={decision} decidedAt={decidedAt} withDate />
        {made && <span className="text-xs text-muted-foreground">{made.emailed ? 'Email sent' : 'Not emailed'}</span>}
      </div>
    );
  }

  const accepted = confirm === 'accepted';
  return (
    <>
      <Button size="sm" className={PRESS} onClick={() => setConfirm('accepted')} disabled={busy}>
        <ThumbsUp aria-hidden />
        Move forward
      </Button>
      <Button size="sm" variant="outline" className={PRESS} onClick={() => setConfirm('rejected')} disabled={busy}>
        <X aria-hidden />
        Not selected
      </Button>
      <Dialog open={confirm !== null} onOpenChange={(open) => !open && !busy && setConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{accepted ? `Move ${name} forward?` : `Mark ${name} as not selected?`}</DialogTitle>
            <DialogDescription>
              {email ? (
                <>
                  This emails {email} and can&apos;t be undone.{' '}
                  {accepted
                    ? 'The email says your team would like to move forward and will contact them about next steps.'
                    : 'The email thanks them for sharing their work and says you won’t move forward this time, with no reasons or scores.'}
                </>
              ) : (
                <>There&apos;s no email address for this candidate, so only the decision is saved. It can&apos;t be undone.</>
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" className={PRESS} disabled={busy}>
                Cancel
              </Button>
            </DialogClose>
            <Button className={PRESS} onClick={() => confirm && decide(confirm)} disabled={busy}>
              {busy && <Loader2 className="animate-spin" aria-hidden />}
              {accepted ? 'Move forward' : 'Not selected'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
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

'use client';

// The two "delete for good" dialogs: a candidate (DELETE /admin/invites/:id, from the candidate page and the
// candidates table) and a campaign (DELETE /admin/campaigns/:id, from its page). Neither can be undone, so the
// Delete button stays disabled until the candidate's name or email, or the campaign's name, is typed. The toast
// says "deleted" only after the backend answers; then every list on screen reloads (invalidate) and the caller
// moves on (onDeleted). A 404 means it is already gone (someone else deleted it): the dialog says so and moves on
// the same way. Only a campaign's owner or admins see the controls that open them
// (canDeleteInvite, canDeleteCampaign in src/lib/account.ts).
import { Loader2, Trash2 } from 'lucide-react';
import { useId, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api } from '@/lib/api';
import { ApiError } from '@/lib/mock/api';
import { plural } from '@/lib/stage';
import type { Campaign, InviteRow } from '@/lib/types';
import { invalidate } from './use-data';

type OpenProps = { open: boolean; onOpenChange: (open: boolean) => void; onDeleted?: () => void };

export function DeleteCandidateDialog({
  invite,
  name,
  ...props
}: OpenProps & { invite: Pick<InviteRow, 'id' | 'candidateEmail' | 'candidateName'>; name: string /* as the page shows it */ }) {
  const answers = [invite.candidateName, invite.candidateEmail].filter((v): v is string => Boolean(v?.trim()));
  const ask = invite.candidateName && invite.candidateEmail ? 'their name or email' : invite.candidateName ? 'their name' : 'their email';
  return (
    <ConfirmDelete
      {...props}
      title="Delete this candidate?"
      body={`This permanently deletes ${name}'s invite, shared sessions, report and timeline. It can't be undone.`}
      ask={ask}
      shown={answers[0] ?? ''}
      answers={answers}
      done="Candidate deleted"
      remove={() => api.deleteInvite(invite.id)}
    />
  );
}

export function DeleteCampaignDialog({ campaign, ...props }: OpenProps & { campaign: Pick<Campaign, 'id' | 'name' | 'counts'> }) {
  return (
    <ConfirmDelete
      {...props}
      title="Delete this campaign?"
      body={`This permanently deletes the campaign and everything in it: all ${plural(campaign.counts.applied, 'candidate')} with their sessions, reports and timelines, team access and pending team invites, and its rubric. It can't be undone.`}
      ask="the campaign's name"
      shown={campaign.name}
      answers={[campaign.name]}
      done="Campaign deleted"
      remove={() => api.deleteCampaign(campaign.id)}
    />
  );
}

function ConfirmDelete({
  open,
  onOpenChange,
  onDeleted,
  title,
  body,
  ask,
  shown,
  answers,
  done,
  remove,
}: OpenProps & { title: string; body: string; ask: string; shown: string; answers: string[]; done: string; remove: () => Promise<unknown> }) {
  const id = useId();
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  // Any of the answers, ignoring case and spaces around it.
  const confirmed = answers.some((a) => a.trim().toLowerCase() === typed.trim().toLowerCase() && a.trim() !== '');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!confirmed || busy) return;
    setBusy(true);
    const finish = () => {
      setTyped('');
      onOpenChange(false);
      invalidate();
      onDeleted?.();
    };
    try {
      await remove();
      toast.success(done);
      finish();
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        toast.info('It was already deleted.');
        finish();
      } else {
        toast.error(err instanceof Error ? err.message : 'That couldn’t be deleted. Try again.');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (busy) return;
        if (!next) setTyped('');
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{body}</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-confirm`} className="block font-normal">
              To confirm, type {ask}: <span className="font-medium break-words">{shown}</span>
            </Label>
            <Input id={`${id}-confirm`} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" spellCheck={false} disabled={busy} />
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={busy}>
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" variant="destructive" disabled={!confirmed || busy}>
              {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Trash2 aria-hidden />}
              Delete
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

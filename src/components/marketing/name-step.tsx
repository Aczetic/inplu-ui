'use client';

// "Your name", on the downloads page (/start/claude-code?code=…) when the candidate's invite has no name yet
// (eval-backend docs/ACCOUNTS.md "Round 2, phase 1"): a recruiter may have invited them by email alone. It
// calls api.setCandidateName (live: /api/invite/name -> POST /v0/invites/:code/name) and moves on only once
// the answer is back. start-flow.tsx decides when to show it (api.getPublicInvite) and shows the install
// steps after it.
import { ArrowRight, Loader2, UserRound } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { TOO_MANY } from '@/components/marketing/apply-form';
import { Reveal } from '@/components/marketing/reveal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { checkPersonName } from '@/lib/account';
import { api } from '@/lib/api';
import { ApiError } from '@/lib/mock/api';

type NameStepProps = {
  code: string;
  onDone: () => void; // the name is saved, or the invite is closed (409) and there is nothing to name
};

export function NameStep({ code, onDone }: NameStepProps) {
  const id = useId();
  const ref = useRef<HTMLInputElement>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // The name is the one thing to do here, so start in the field.
  useEffect(() => ref.current?.focus({ preventScroll: true }), []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const problem = checkPersonName(name);
    if (problem) {
      setError(problem);
      ref.current?.focus();
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await api.setCandidateName(code, name.trim());
      onDone();
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 0;
      // A closed invite has nothing to name; the steps say what happens next.
      if (status === 409) return onDone();
      setError(
        status === 429
          ? TOO_MANY
          : status === 404
            ? 'We couldn’t find this invite code. Check the invite email.'
            : status === 400
              ? 'That name wasn’t accepted. Use letters and spaces, without links.'
              : 'We couldn’t save your name right now. Try again in a minute.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Reveal>
      <section aria-labelledby={`${id}-title`}>
        <form onSubmit={submit} noValidate className="flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:flex-row sm:gap-5 sm:p-6">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl border bg-background">
            <UserRound aria-hidden className="size-[18px]" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id={`${id}-title`} className="font-medium">
              First, your name
            </h2>
            <p className="mt-1.5 text-[15px] text-pretty text-muted-foreground">So the hiring team knows whose sessions these are. Then we’ll show you the steps.</p>
            <Label htmlFor={id} className="mt-4 block text-sm font-medium">
              Your name
            </Label>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <Input
                ref={ref}
                id={id}
                autoComplete="name"
                value={name}
                maxLength={100}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="First and last name"
                aria-invalid={Boolean(error)}
                aria-describedby={error ? `${id}-error` : undefined}
                className="h-11 text-base"
              />
              <Button type="submit" size="lg" className="h-11 px-5" disabled={saving}>
                {saving ? <Loader2 className="animate-spin" aria-hidden /> : <ArrowRight aria-hidden />}
                {saving ? 'Saving' : 'Continue'}
              </Button>
            </div>
            {error && (
              <p id={`${id}-error`} role="alert" className="mt-2 text-sm text-danger">
                {error}
              </p>
            )}
          </div>
        </form>
      </section>
    </Reveal>
  );
}

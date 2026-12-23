'use client';

// The candidate's invite code and the install steps that use it. The code comes from ?code= in the invite
// email's link (shown as is; one that doesn't look right can be fixed here). Without a code:
// - with ?c= (carried from the careers-page link /start?c=): the campaign's email form ("Get my invite code",
//   apply-form.tsx), since the code only ever comes by email. The campaign is looked up first
//   (api.getPublicCampaign): one that takes no new candidates says why instead of showing the form (closed,
//   expired or full: CANDIDATE_CLOSED_TEXT in wording.ts), and so does the apply answer's 409;
// - without it: a line saying where codes come from.
// Either way "I have a code" opens the code field, so nobody arriving without a link is stuck. Until a code is
// known the install command shows the INV-XXXX-XXXX placeholder.
// Once a code is known, the page looks up its invite (api.getPublicInvite; live: /api/invite). An open invite
// without a name asks "Your name" first (name-step.tsx) and shows the steps after it. If the lookup fails, the
// steps show anyway: the name is nice to have, not a reason to block the candidate.
// The campaign's message for candidates (its company, role and text) sits at the top (CampaignMessage): from
// the invite lookup once a code is known, so candidates who come from the invite email see it too, otherwise
// from the ?c= campaign lookup.
import { Building2, Download, ExternalLink, MessageSquarePlus, Puzzle, Terminal } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useEffect, useId, useState } from 'react';
import { ApplyForm, Sent, type Applicant } from '@/components/marketing/apply-form';
import { CommandBlock } from '@/components/marketing/command-block';
import { CopyButton } from '@/components/marketing/copy-button';
import { INVITE_CODE_PLACEHOLDER, normalizeInviteCode } from '@/components/marketing/invite-code';
import { NameStep } from '@/components/marketing/name-step';
import { Reveal } from '@/components/marketing/reveal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { installCommands, PLUGIN, uninstallCommands } from '@/lib/brand';
import type { ClosedReason, PublicCampaign, PublicInvite } from '@/lib/types';
import { CANDIDATE_CLOSED_TEXT } from '@/lib/wording';

const CLAUDE_CODE_SETUP_URL = 'https://code.claude.com/docs/en/setup';

/** Reads the code and the campaign from the URL. Must sit inside a Suspense boundary. */
export function StartFlowFromUrl() {
  const params = useSearchParams();
  const raw = params.get('code');
  const campaignId = params.get('c')?.trim() || null;
  // key: a different code or campaign in the URL starts the flow fresh.
  return <StartFlow key={`${raw ?? ''}|${campaignId ?? ''}`} urlCode={raw} campaignId={campaignId} />;
}

/** Shown in the static shell before the URL is read. */
export function StartFlowFallback() {
  return <StartFlow urlCode={null} campaignId={null} pending />;
}

// The campaign behind ?c=: usable until the lookup or the apply route says it is unknown (404) or takes no new
// candidates (and why). 'checking' until the lookup answers; if it fails, the form shows: the apply answer still says.
type CampaignState = 'checking' | 'open' | 'gone' | ClosedReason;

// Also returns the campaign itself (null until found), for its message.
function useCampaignState(campaignId: string | null): [CampaignState, (next: CampaignState) => void, PublicCampaign | null] {
  const [state, setState] = useState<{ id: string; state: CampaignState; campaign: PublicCampaign | null } | null>(null);
  useEffect(() => {
    if (!campaignId) return;
    let current = true;
    api
      .getPublicCampaign(campaignId)
      .then((c) => current && setState({ id: campaignId, state: !c ? 'gone' : c.open ? 'open' : (c.reason ?? 'closed'), campaign: c }))
      .catch(() => current && setState({ id: campaignId, state: 'open', campaign: null }));
    return () => {
      current = false;
    };
  }, [campaignId]);
  const found = state && state.id === campaignId ? state : null;
  const value: CampaignState = !campaignId ? 'open' : found ? found.state : 'checking';
  return [value, (next) => campaignId && setState({ id: campaignId, state: next, campaign: found?.campaign ?? null }), found?.campaign ?? null];
}

// Whether to ask the candidate's name for this code: 'ask' for an open invite without one, 'done' otherwise
// (named, closed, unknown, or the lookup failed). Until the answer for the current code is back: checking.
type NameState = 'checking' | 'ask' | 'done';

// Also returns the invite itself (null until looked up, or when unknown or the lookup failed), for its message.
function useNameState(code: string | null): [NameState, () => void, PublicInvite | null] {
  const [answer, setAnswer] = useState<{ code: string; state: NameState; invite: PublicInvite | null } | null>(null);
  useEffect(() => {
    if (!code) return;
    let current = true;
    api
      .getPublicInvite(code)
      .then((invite) => {
        const open = invite && (invite.status === 'pending' || invite.status === 'accepted');
        if (current) setAnswer({ code, state: open && !invite.candidateName ? 'ask' : 'done', invite });
      })
      .catch(() => current && setAnswer({ code, state: 'done', invite: null }));
    return () => {
      current = false;
    };
  }, [code]);
  const found = answer?.code === code ? answer : null;
  const state: NameState = !code ? 'done' : found ? found.state : 'checking';
  return [state, () => code && setAnswer({ code, state: 'done', invite: found?.invite ?? null }), found?.invite ?? null];
}

function StartFlow({ urlCode, campaignId, pending = false }: { urlCode: string | null; campaignId: string | null; pending?: boolean }) {
  const [code, setCode] = useState<string | null>(() => normalizeInviteCode(urlCode));
  const [editing, setEditing] = useState(false);
  const [haveCode, setHaveCode] = useState(false); // "I have a code" was clicked
  const [campaign, setCampaign, campaignInfo] = useCampaignState(pending ? null : campaignId);
  const [sent, setSent] = useState<{ email: string; again: boolean } | null>(null);
  const [last, setLast] = useState<Applicant>({ name: '', email: '' }); // kept for "Use a different email"
  const [marketplaceCommand, installCommand] = installCommands(code ?? INVITE_CODE_PLACEHOLDER);
  const askByEmail = Boolean(campaignId) && campaign === 'open';
  const [nameState, nameDone, invite] = useNameState(pending ? null : code);
  // The message: the invite's campaign once a code is looked up; otherwise (no code, or the lookup failed) the ?c= one.
  const message = code && invite ? invite : campaignInfo;

  function accept(next: string) {
    setCode(next);
    setEditing(false);
    // Keep the code in the address bar so a reload doesn't lose it.
    const url = new URL(window.location.href);
    url.searchParams.set('code', next);
    window.history.replaceState(window.history.state, '', url);
  }

  return (
    <div className="space-y-14">
      {message?.candidateText && <CampaignMessage company={message.company} role={message.role} text={message.candidateText} />}

      <Reveal>
        <section aria-labelledby="code-title">
          <h2 id="code-title" className="text-sm font-medium">
            Your invite code
          </h2>
          {pending ? (
            <Skeleton className="mt-3 h-[76px] w-full rounded-2xl" />
          ) : code && !editing ? (
            <>
              <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl border bg-card py-3 pr-3 pl-5 sm:pl-6">
                <span className="min-w-0 font-mono text-2xl font-medium tracking-[0.08em] break-all sm:text-4xl">{code}</span>
                <CopyButton value={code} label="Copy invite code" size="icon" className="pointer-coarse:-m-1.5 pointer-coarse:size-11" />
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                It’s already filled in below.{' '}
                <button type="button" onClick={() => setEditing(true)} className="underline underline-offset-4 hover:text-foreground">
                  Use a different code
                </button>
              </p>
            </>
          ) : urlCode || editing ? (
            // A code in the link that doesn't look right, or "Use a different code".
            <CodeForm initial={urlCode ?? code ?? ''} onValid={accept} fromUrl={Boolean(urlCode) && !editing} />
          ) : (
            <>
              {campaign === 'checking' ? (
                <Skeleton className="mt-3 h-40 w-full rounded-2xl" />
              ) : askByEmail && campaignId ? (
                sent ? (
                  <div className="mt-3">
                    <Sent email={sent.email} again={sent.again} onDifferent={() => setSent(null)}>
                      Open the link in that email, or put the code in the install command below.
                    </Sent>
                  </div>
                ) : (
                  <div className="mt-3">
                    <ApplyForm
                      campaignId={campaignId}
                      initial={last}
                      help="Already got your invite code by email? Open the link in that email, or put the code in the install command below."
                      onSent={(applicant, again) => {
                        setLast(applicant);
                        setSent({ email: applicant.email, again });
                      }}
                      onGone={() => setCampaign('gone')}
                      onClosed={(reason) => setCampaign(reason)}
                    />
                  </div>
                )
              ) : (
                <p className="mt-2 text-[15px] text-balance text-muted-foreground">
                  {campaign === 'gone'
                    ? 'The link you came from doesn’t work, so we can’t send a code from here. Check with the company that shared it.'
                    : campaign !== 'open'
                      ? `${CANDIDATE_CLOSED_TEXT[campaign]} We can’t send a new code from here.`
                      : 'Invite codes come by email, from the company that invited you or when you ask for one on the link from its careers page.'}
                </p>
              )}
              {haveCode ? (
                <CodeForm initial="" onValid={accept} fromUrl={false} />
              ) : (
                <button
                  type="button"
                  onClick={() => setHaveCode(true)}
                  className="mt-3 text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground pointer-coarse:-my-3 pointer-coarse:mt-0 pointer-coarse:py-3"
                >
                  I have a code
                </button>
              )}
            </>
          )}
        </section>
      </Reveal>

      {nameState === 'ask' && code ? (
        <NameStep code={code} onDone={nameDone} />
      ) : nameState === 'checking' ? (
        <div className="space-y-4" aria-busy="true" aria-label="Checking your invite">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-28 w-full rounded-2xl" />
          <Skeleton className="h-28 w-full rounded-2xl" />
        </div>
      ) : (
        <section aria-labelledby="steps-title">
          <Reveal>
            <h2 id="steps-title" className="text-2xl font-semibold tracking-tight">
              Four steps
            </h2>
          </Reveal>
          <ol className="mt-6 space-y-4">
            <Step n={1} icon={Terminal} title="Have Claude Code installed">
              <p>
                If you don’t have it yet, follow{' '}
                <a href={CLAUDE_CODE_SETUP_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-foreground underline underline-offset-4">
                  Anthropic’s install guide
                  <ExternalLink aria-hidden className="size-3.5" />
                </a>
                .
              </p>
            </Step>
            <Step n={2} icon={Download} title="Download the plugin">
              <p>Unzip it. You get a folder called inplu-plugin.</p>
              <Button asChild variant="outline" size="lg" className="mt-3 h-11 px-4">
                <a href={PLUGIN.downloadUrl} download>
                  <Download data-icon="inline-start" />
                  Download plugin
                </a>
              </Button>
            </Step>
            <Step n={3} icon={Puzzle} title="Install it with your code">
              <p>
                In a terminal, go to the folder that contains inplu-plugin and run these two commands.{' '}
                {code
                  ? 'Your invite code is already in the second one.'
                  : `Your code goes where it says ${INVITE_CODE_PLACEHOLDER}. The link in your invite email fills it in for you.`}
              </p>
              <CommandBlock command={marketplaceCommand} className="mt-3" />
              <CommandBlock command={installCommand} className="mt-2" />
              <div className="mt-5 rounded-lg border bg-muted/30 p-3">
                <p className="font-medium text-foreground">Installed it before, for another invite?</p>
                <p className="mt-1">
                  Your old invite code is saved with the plugin, so remove it first, then run the two commands above with your new
                  code.
                </p>
                <CommandBlock command={uninstallCommands[0]} className="mt-3" />
                <CommandBlock command={uninstallCommands[1]} className="mt-2" />
              </div>
            </Step>
            <Step n={4} icon={MessageSquarePlus} title="Start a new session and share">
              <p>
                Open a <strong className="font-medium text-foreground">new</strong> Claude Code session and type:
              </p>
              <CommandBlock command={PLUGIN.shareCommand} prompt=">" className="mt-3" />
              <p className="mt-3">Read and accept the terms, pick the sessions you want to share, then submit. Submitting is final.</p>
            </Step>
          </ol>
        </section>
      )}
    </div>
  );
}

// The campaign's message for candidates, as the recruiter wrote it (line breaks kept).
function CampaignMessage({ company, role, text }: { company: string | null; role: string | null; text: string }) {
  return (
    <Reveal>
      <section aria-labelledby="message-title" className="rounded-2xl border bg-card p-5 sm:p-6">
        <div className="flex items-center gap-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl border bg-background">
            <Building2 aria-hidden className="size-[18px]" />
          </span>
          <div className="min-w-0">
            <h2 id="message-title" className="font-medium break-words">
              From {company ?? 'the hiring team'}
            </h2>
            {role && <p className="text-sm break-words text-muted-foreground">{role}</p>}
          </div>
        </div>
        <p className="mt-4 text-[15px] leading-relaxed break-words whitespace-pre-line text-pretty">{text}</p>
      </section>
    </Reveal>
  );
}

function CodeForm({ initial, onValid, fromUrl }: { initial: string; onValid: (code: string) => void; fromUrl: boolean }) {
  const id = useId();
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | null>(
    fromUrl ? 'The code in your link doesn’t look right. Check the invite email and paste it here.' : null,
  );

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const code = normalizeInviteCode(value);
    if (code) {
      setError(null);
      onValid(code);
    } else {
      setError('That isn’t a valid code. It looks like INV-7KQ2-M9XH.');
    }
  }

  return (
    <form onSubmit={submit} noValidate className="mt-3 rounded-2xl border bg-card p-5">
      <Label htmlFor={id} className="text-sm text-muted-foreground">
        Paste the code from your invite email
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
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className="h-11 font-mono text-base tracking-[0.06em] uppercase placeholder:normal-case"
        />
        <Button type="submit" size="lg" className="h-11 px-5">
          Use this code
        </Button>
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </form>
  );
}

type StepProps = {
  n: number;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  title: string;
  children: React.ReactNode;
};

function Step({ n, icon: Icon, title, children }: StepProps) {
  return (
    <li>
      <Reveal delay={0.04 * n}>
        <div className="flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:flex-row sm:gap-5 sm:p-6">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl border bg-background">
            <Icon aria-hidden className="size-[18px]" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="font-medium text-balance">
              <span className="mr-2 text-sm font-normal text-muted-foreground">Step {n}</span>
              {title}
            </h3>
            <div className="mt-1.5 text-[15px] leading-relaxed text-muted-foreground [&_p]:text-pretty">{children}</div>
          </div>
        </div>
      </Reveal>
    </li>
  );
}

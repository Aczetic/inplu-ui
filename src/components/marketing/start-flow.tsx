'use client';

// The candidate's invite code and the install steps that use it. The code comes from ?code= in the
// invite link; if it is missing or doesn't look right, the candidate can paste it here instead.
import { Download, ExternalLink, MessageSquarePlus, Puzzle, Store, Terminal } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useId, useState } from 'react';
import { CommandBlock } from '@/components/marketing/command-block';
import { CopyButton } from '@/components/marketing/copy-button';
import { INVITE_CODE_PLACEHOLDER, normalizeInviteCode } from '@/components/marketing/invite-code';
import { Reveal } from '@/components/marketing/reveal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { installCommands, PLUGIN } from '@/lib/brand';

const CLAUDE_CODE_SETUP_URL = 'https://code.claude.com/docs/en/setup';

/** Reads the code from the URL. Must sit inside a Suspense boundary. */
export function StartFlowFromUrl() {
  const params = useSearchParams();
  const raw = params.get('code');
  // key: a different code in the URL starts the flow fresh.
  return <StartFlow key={raw ?? ''} urlCode={raw} />;
}

/** Shown in the static shell before the URL is read. */
export function StartFlowFallback() {
  return <StartFlow urlCode={null} pending />;
}

function StartFlow({ urlCode, pending = false }: { urlCode: string | null; pending?: boolean }) {
  const [code, setCode] = useState<string | null>(() => normalizeInviteCode(urlCode));
  const [editing, setEditing] = useState(false);
  const [marketplaceCommand, installCommand] = installCommands(code ?? INVITE_CODE_PLACEHOLDER);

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
                <CopyButton value={code} label="Copy invite code" size="icon" />
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                It’s already filled in below.{' '}
                <button type="button" onClick={() => setEditing(true)} className="underline underline-offset-4 hover:text-foreground">
                  Use a different code
                </button>
              </p>
            </>
          ) : (
            <CodeForm initial={urlCode ?? code ?? ''} onValid={accept} fromUrl={Boolean(urlCode) && !editing} />
          )}
        </section>
      </Reveal>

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
          <Step n={2} icon={Store} title="Add the plugin marketplace">
            <p>Run this in a terminal.</p>
            <CommandBlock command={marketplaceCommand} className="mt-3" />
          </Step>
          <Step n={3} icon={Puzzle} title="Install the plugin with your code">
            <p>{code ? 'Your invite code is already in the command.' : 'Add your invite code above and it will be filled in here.'}</p>
            <CommandBlock command={installCommand} className="mt-3" />
          </Step>
          <Step n={4} icon={MessageSquarePlus} title="Start a new session and share">
            <p>
              Open a <strong className="font-medium text-foreground">new</strong> Claude Code session and type:
            </p>
            <CommandBlock command={PLUGIN.shareCommand} prompt=">" className="mt-3" />
            <p className="mt-3">Read and accept the terms, pick the sessions you want to share, then submit. Submitting is final.</p>
          </Step>
        </ol>

        <Reveal className="mt-6">
          <div className="flex flex-col gap-4 rounded-2xl border border-dashed p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-sm">
              <p className="font-medium">Prefer a manual install?</p>
              <p className="mt-1 text-pretty text-muted-foreground">
                Download the plugin, unzip it and start Claude Code with{' '}
                <code className="font-mono text-[13px] text-foreground">claude --plugin-dir ./{PLUGIN.name}</code>. The share command tells you how to
                add your invite code.
              </p>
            </div>
            <Button asChild variant="outline" size="lg" className="shrink-0">
              <a href={PLUGIN.downloadUrl} download>
                <Download data-icon="inline-start" />
                Download plugin
              </a>
            </Button>
          </div>
        </Reveal>
      </section>
    </div>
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
            <h3 className="font-medium">
              <span className="mr-2 text-sm font-normal text-muted-foreground">Step {n}</span>
              {title}
            </h3>
            <div className="mt-1.5 text-[15px] leading-relaxed text-muted-foreground">{children}</div>
          </div>
        </div>
      </Reveal>
    </li>
  );
}

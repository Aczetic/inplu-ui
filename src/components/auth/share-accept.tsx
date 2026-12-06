'use client';

// /share/accept?token=…: a colleague shared a campaign by email (eval-backend docs/ACCOUNTS.md).
// - Signed in: accept the token, then open the campaign with a toast.
// - Not signed in: sign in or sign up first (with the invited address); both come back here to accept.
// - The token is expired, used, or for another address: say so plainly and offer the way out.
import { AlertTriangle, LoaderCircle, Users } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { authHref, signOut } from '@/lib/auth';
import { PRODUCT_NAME } from '@/lib/brand';
import { AuthShell, AuthStep } from './auth-shell';

// A round icon above the heading, like the dashboard's empty states.
function Badge({ children }: { children: React.ReactNode }) {
  return <div className="mb-4 grid size-10 place-items-center rounded-full border bg-muted/40 text-muted-foreground [&_svg]:size-4">{children}</div>;
}

export function ShareAccept({ token, signedIn, email }: { token: string | null; signedIn: boolean; email: string | null }) {
  const here = token ? `/share/accept?token=${encodeURIComponent(token)}` : '/share/accept';

  if (!token) {
    return (
      <AuthShell>
        <Badge>
          <AlertTriangle />
        </Badge>
        <h1 className="text-lg font-semibold tracking-tight">This link is incomplete</h1>
        <p className="mt-1 text-sm text-muted-foreground">Open the link from the email again. If it still doesn&rsquo;t work, ask the person who shared the campaign to send it again.</p>
        <Button asChild variant="outline" className="mt-6 h-9 w-full">
          <Link href="/dashboard">Go to the dashboard</Link>
        </Button>
      </AuthShell>
    );
  }

  if (!signedIn) {
    return (
      <AuthShell>
        <Badge>
          <Users />
        </Badge>
        <h1 className="text-lg font-semibold tracking-tight">A campaign was shared with you</h1>
        <p className="mt-1 text-sm text-pretty text-muted-foreground">
          Sign in with the email address the invite was sent to, and the campaign opens. New to {PRODUCT_NAME}? Create an account with that address.
        </p>
        <div className="mt-6 space-y-2">
          <Button asChild className="h-9 w-full">
            <Link href={authHref('/login', here)}>Sign in</Link>
          </Button>
          <Button asChild variant="outline" className="h-9 w-full">
            <Link href={authHref('/signup', here)}>Create an account</Link>
          </Button>
        </div>
      </AuthShell>
    );
  }

  return <Accepting token={token} email={email} here={here} />;
}

function Accepting({ token, email, here }: { token: string; email: string | null; here: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  // The token works once, so accept it once, even when React runs the effect twice in development.
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    api
      .acceptShare(token)
      .then(({ campaignId }) => {
        toast.success('Campaign added', { description: 'It’s now in your campaigns.' });
        router.replace(`/dashboard/campaigns/${campaignId}`);
      })
      .catch((err: unknown) => setError(err instanceof Error && err.message ? err.message : 'Something went wrong. Try again.'));
  }, [token, router]);

  // Signs out, then signs in again (here) with the invited address.
  async function switchAccount() {
    await signOut();
    window.location.assign(authHref('/login', here));
  }

  return (
    <AuthShell>
      <AuthStep stepKey={error ? 'error' : 'busy'}>
        {error ? (
          <>
            <Badge>
              <AlertTriangle />
            </Badge>
            <h1 className="text-lg font-semibold tracking-tight">This link didn&rsquo;t work</h1>
            <p role="alert" className="mt-1 text-sm text-pretty text-muted-foreground">
              {error}
            </p>
            {email && (
              <p className="mt-3 text-sm text-pretty break-words text-muted-foreground">
                You&rsquo;re signed in as <span className="font-medium text-foreground">{email}</span>.
              </p>
            )}
            <div className="mt-6 space-y-2">
              <Button asChild className="h-9 w-full">
                <Link href="/dashboard/campaigns">Go to your campaigns</Link>
              </Button>
              {email && (
                <Button variant="outline" className="h-9 w-full" onClick={switchAccount}>
                  Sign in with another email
                </Button>
              )}
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center py-6 text-center" aria-busy="true">
            <LoaderCircle className="size-5 animate-spin text-muted-foreground" aria-hidden />
            <p className="mt-3 text-sm text-muted-foreground" role="status">
              Adding the campaign to your account
            </p>
          </div>
        )}
      </AuthStep>
    </AuthShell>
  );
}

// Shown in the static shell before the request is read.
export function ShareAcceptFallback() {
  return (
    <AuthShell>
      <div className="flex flex-col items-center py-6 text-center" aria-busy="true">
        <LoaderCircle className="size-5 animate-spin text-muted-foreground" aria-hidden />
        <p className="mt-3 text-sm text-muted-foreground">Opening the link</p>
      </div>
    </AuthShell>
  );
}

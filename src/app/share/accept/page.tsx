// /share/accept?token=…: the link in a "campaign shared with you" email. Public (not in src/proxy.ts's
// matcher), so it can tell people who aren't signed in what to do. The session is read here on the
// server because the cookie is httpOnly; with the mock there is no sign-in, so everyone counts as signed in.
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { Suspense } from 'react';
import { ShareAccept, ShareAcceptFallback } from '@/components/auth/share-accept';
import { LIVE_DATA } from '@/lib/live/mode';
import { readSession, SESSION_COOKIE } from '@/lib/live/session';

export const metadata: Metadata = { title: 'Shared campaign', robots: { index: false } };

export default function ShareAcceptPage({ searchParams }: PageProps<'/share/accept'>) {
  return (
    <Suspense fallback={<ShareAcceptFallback />}>
      <WithSession searchParams={searchParams} />
    </Suspense>
  );
}

// Reads the token and the session at request time (inside Suspense, as Cache Components requires).
async function WithSession({ searchParams }: Pick<PageProps<'/share/accept'>, 'searchParams'>) {
  const { token } = await searchParams;
  const session = LIVE_DATA ? await readSession((await cookies()).get(SESSION_COOKIE)?.value) : null;
  return <ShareAccept token={typeof token === 'string' && token ? token : null} signedIn={!LIVE_DATA || session !== null} email={session?.email ?? null} />;
}

// The candidate's status page (/status?code=…), linked from the decision emails, the downloads page and the
// footer. The candidate enters their invite code and sees where their application stands
// (src/components/marketing/status-check.tsx). Public, no sign-in; never shows scores.
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Reveal } from '@/components/marketing/reveal';
import { StatusCheckFallback, StatusCheckFromUrl } from '@/components/marketing/status-check';
import { CONTACT_EMAIL, PRODUCT_NAME } from '@/lib/brand';

export const metadata: Metadata = {
  title: 'Check your status',
  description: `See where your application stands, with the invite code from your ${PRODUCT_NAME} invite.`,
  robots: { index: false },
};

export default function StatusPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 pt-14 pb-24 sm:px-6 sm:pt-20">
      <Reveal>
        <p className="text-base font-medium text-muted-foreground">For candidates</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-[-0.03em] text-balance sm:text-5xl">Check your status.</h1>
        <p className="mt-5 text-lg text-pretty text-muted-foreground">
          Enter the invite code from your email to see where your application stands: still to submit, with the hiring team, or decided.
        </p>
      </Reveal>

      <div className="mt-12">
        <Suspense fallback={<StatusCheckFallback />}>
          <StatusCheckFromUrl />
        </Suspense>
      </div>

      <p className="mt-10 text-sm text-pretty text-muted-foreground">
        Questions about the role itself go to the hiring team. Trouble with this page? Write to{' '}
        <a href={`mailto:${CONTACT_EMAIL}`} className="text-foreground underline underline-offset-4">
          {CONTACT_EMAIL}
        </a>
        .
      </p>
    </div>
  );
}

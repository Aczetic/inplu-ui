import type { Metadata } from 'next';
import { Suspense } from 'react';
import { SignupForm, SignupFromUrl } from '@/components/auth/signup-form';

export const metadata: Metadata = { title: 'Create an account', robots: { index: false } };

// The form reads ?next= from the URL, so it sits in Suspense; the static shell shows it without one.
export default function SignupPage() {
  return (
    <Suspense fallback={<SignupForm />}>
      <SignupFromUrl />
    </Suspense>
  );
}

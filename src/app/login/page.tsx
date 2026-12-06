import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoginForm, LoginFromUrl } from '@/components/auth/login-form';

export const metadata: Metadata = { title: 'Sign in', robots: { index: false } };

// The form reads ?next= from the URL, so it sits in Suspense; the static shell shows it without one.
export default function LoginPage() {
  return (
    <Suspense fallback={<LoginForm />}>
      <LoginFromUrl />
    </Suspense>
  );
}

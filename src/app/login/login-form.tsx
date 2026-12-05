'use client';

import { ArrowLeft, Eye, EyeOff, LoaderCircle } from 'lucide-react';
import { motion, MotionConfig } from 'motion/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Wordmark } from '@/components/dashboard/wordmark';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CONTACT_EMAIL } from '@/lib/brand';
import { LIVE_DATA } from '@/lib/live/mode';

// Where to go after signing in: the page the proxy sent us from (?next=…), if it is a dashboard page.
function nextPath() {
  const next = new URLSearchParams(window.location.search).get('next');
  return next && next.startsWith('/dashboard') ? next : '/dashboard';
}

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    // With the mock, any email and password will do. With live data only the shared password is checked.
    if (!LIVE_DATA && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError('Enter the email address you use for work.');
    if (!password) return setError('Enter your password.');
    setError(null);
    setBusy(true);
    if (!LIVE_DATA) return router.push('/dashboard');

    try {
      const res = await fetch('/api/session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) });
      if (res.ok) {
        // A full page load, so the new cookie is sent and no redirect cached by the router is reused.
        window.location.assign(nextPath());
        return;
      }
      const data = await res.json().catch(() => null);
      setError(data?.message ?? 'Signing in didn’t work. Try again.');
    } catch {
      setError('Signing in didn’t work. Check your connection and try again.');
    }
    setBusy(false);
  }

  return (
    <MotionConfig reducedMotion="user">
      <main className="relative flex min-h-dvh flex-1 flex-col items-center justify-center bg-muted/30 px-4 py-12">
        <div className="absolute top-4 right-4 left-4 flex items-center justify-between">
          <Button asChild variant="ghost" size="sm" className="text-muted-foreground">
            <Link href="/">
              <ArrowLeft />
              Back to home
            </Link>
          </Button>
          <ThemeToggle />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          className="w-full max-w-sm"
        >
          <div className="mb-6 flex justify-center">
            <Wordmark className="text-lg" />
          </div>
          <div className="rounded-xl border bg-card p-6 text-card-foreground shadow-sm">
            <h1 className="text-lg font-semibold tracking-tight">Sign in</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {LIVE_DATA ? 'Enter your hiring team’s dashboard password.' : 'To your hiring team’s dashboard.'}
            </p>

            <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
              {!LIVE_DATA && (
                <div className="space-y-1.5">
                  <Label htmlFor="email">Work email</Label>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    autoFocus
                    placeholder="you@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    aria-invalid={error?.includes('email') || undefined}
                  />
                </div>
              )}
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between">
                  <Label htmlFor="password">Password</Label>
                  <a href={`mailto:${CONTACT_EMAIL}?subject=Password%20reset`} className="text-xs text-muted-foreground hover:text-foreground">
                    Forgot password?
                  </a>
                </div>
                <div className="relative">
                  <Input
                    id="password"
                    type={show ? 'text' : 'password'}
                    autoComplete="current-password"
                    autoFocus={LIVE_DATA}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pr-9"
                    aria-invalid={error?.includes('password') || undefined}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    className="absolute top-1/2 right-1.5 -translate-y-1/2 text-muted-foreground"
                    onClick={() => setShow((s) => !s)}
                    aria-label={show ? 'Hide password' : 'Show password'}
                    aria-pressed={show}
                  >
                    {show ? <EyeOff /> : <Eye />}
                  </Button>
                </div>
              </div>

              {error && (
                <p role="alert" className="text-sm text-danger">
                  {error}
                </p>
              )}

              <motion.div whileTap={{ scale: 0.98 }}>
                <Button type="submit" className="h-9 w-full" disabled={busy}>
                  {busy && <LoaderCircle className="animate-spin" />}
                  {busy ? 'Signing in' : 'Sign in'}
                </Button>
              </motion.div>
            </form>
          </div>
          <p className="mt-6 text-center text-xs text-muted-foreground">
            Candidates don&rsquo;t need an account: open the link in your invite email instead.
          </p>
        </motion.div>
      </main>
    </MotionConfig>
  );
}

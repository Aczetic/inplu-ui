'use client';

// Settings: the signed-in account's own settings, read from GET /admin/me and saved with PATCH /admin/me
// (eval-backend docs/ACCOUNTS.md, "Account settings"). Every section shown here is backed by the API:
// nothing pretends to save. Each Save sends only its own fields, shows "saved" only after the API
// answers, and shows the API's error otherwise. Team access is per campaign (Share on a campaign page),
// so the Team section points there instead of keeping a separate member list. Notifications aren't built,
// so there is no section for them.
import { AlertTriangle, ArrowRight, Loader2, Plus, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { CampaignStatusBadge } from '@/components/campaigns/campaign-parts';
import { canAdminCampaign, checkRole, INVITE_TTL_MAX, INVITE_TTL_MIN, ROLE_MAX_LENGTH, ROLES_MAX } from '@/lib/account';
import { api } from '@/lib/api';
import { PRODUCT_NAME } from '@/lib/brand';
import { plural } from '@/lib/stage';
import type { AccountUpdate, User } from '@/lib/types';
import { FadeIn } from './motion';
import { EmptyState, PageHeader } from './page-header';
import { invalidate, useCampaigns, useMe } from './use-data';

const errorText = (err: unknown) => (err instanceof Error && err.message ? err.message : 'Your changes weren’t saved. Try again.');

// Saves one section's fields. Returns the updated account, or null when the API refused (the error is
// already shown). invalidate() lets the rest of the dashboard (the user menu) pick up the change.
function useSave(what: string) {
  const [saving, setSaving] = useState(false);
  async function save(update: AccountUpdate): Promise<User | null> {
    setSaving(true);
    try {
      const user = await api.updateMe(update);
      toast.success(`${what} saved`);
      invalidate();
      return user;
    } catch (err) {
      toast.error(errorText(err));
      return null;
    } finally {
      setSaving(false);
    }
  }
  return { saving, save };
}

function Section({
  title,
  description,
  children,
  onSave,
  saving,
  dirty,
}: {
  title: string;
  description: React.ReactNode;
  children: React.ReactNode;
  onSave?: () => void;
  saving?: boolean;
  dirty?: boolean;
}) {
  const body = (
    <>
      {children}
      {onSave && (
        <div className="flex justify-end">
          <Button type="submit" size="sm" disabled={saving || !dirty}>
            {saving && <Loader2 className="animate-spin" aria-hidden />}
            {saving ? 'Saving' : 'Save'}
          </Button>
        </div>
      )}
    </>
  );
  return (
    <section className="grid gap-4 border-b py-6 last:border-0 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-8">
      <div>
        <h2 className="text-sm font-medium">{title}</h2>
        <div className="mt-1 text-sm text-muted-foreground">{description}</div>
      </div>
      {onSave ? (
        <form
          className="min-w-0 space-y-4"
          aria-busy={saving}
          onSubmit={(e) => {
            e.preventDefault();
            if (!saving) onSave();
          }}
        >
          {body}
        </form>
      ) : (
        <div className="min-w-0 space-y-4">{body}</div>
      )}
    </section>
  );
}

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}

export function SettingsView() {
  const { me, loading, reload } = useMe();

  return (
    <FadeIn className="space-y-2">
      <PageHeader title="Settings" description="Your account, your company’s details, suggested roles and how long invites last." />

      <div className="mt-4 rounded-xl border bg-card px-4 sm:px-6">
        {me ? (
          <>
            <AccountSection me={me} />
            <CompanySection me={me} />
            <RolesSection me={me} />
            <InvitesSection me={me} />
            <TeamSection />
          </>
        ) : loading ? (
          <SettingsSkeleton />
        ) : (
          // Never fall back to made-up values: without the account there is nothing to edit.
          <EmptyState icon={<AlertTriangle />} title="Your settings couldn’t be loaded">
            <p>Check your connection and try again.</p>
            <Button variant="outline" size="sm" className="mt-4" onClick={reload}>
              Try again
            </Button>
          </EmptyState>
        )}
      </div>
    </FadeIn>
  );
}

/* ---------- Your account: name and company (email is the sign-in address) ---------- */

function AccountSection({ me }: { me: User }) {
  const [saved, setSaved] = useState({ name: me.name, company: me.company });
  const [form, setForm] = useState(saved);
  const { saving, save } = useSave('Your account');
  const dirty = form.name.trim() !== saved.name || form.company.trim() !== saved.company;

  async function onSave() {
    const user = await save({ name: form.name.trim(), company: form.company.trim() });
    if (!user) return;
    const next = { name: user.name, company: user.company };
    setSaved(next);
    setForm(next);
  }

  return (
    <Section title="Your account" description="Your name and company. Emails to candidates about your decisions use the company name." onSave={onSave} saving={saving} dirty={dirty}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="account-name" label="Name">
          <Input id="account-name" autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} disabled={saving} />
        </Field>
        <Field id="account-company" label="Company">
          <Input id="account-company" autoComplete="organization" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} disabled={saving} />
        </Field>
      </div>
      <Field id="account-email" label="Email" hint="You sign in with this address. It can’t be changed here.">
        <Input id="account-email" type="email" value={me.email} readOnly aria-describedby="account-email-hint" className="bg-muted/40 text-muted-foreground" />
      </Field>
    </Section>
  );
}

/* ---------- Company profile: website and reply-to ---------- */

function CompanySection({ me }: { me: User }) {
  const [saved, setSaved] = useState({ website: me.website ?? '', replyTo: me.replyTo ?? '' });
  const [form, setForm] = useState(saved);
  const { saving, save } = useSave('Company profile');
  const dirty = form.website.trim() !== saved.website || form.replyTo.trim() !== saved.replyTo;

  async function onSave() {
    // An empty field clears the setting.
    const user = await save({ website: form.website.trim() || null, replyTo: form.replyTo.trim() || null });
    if (!user) return;
    const next = { website: user.website ?? '', replyTo: user.replyTo ?? '' };
    setSaved(next);
    setForm(next);
  }

  return (
    <Section title="Company profile" description="Your company’s website, and where candidates’ replies go." onSave={onSave} saving={saving} dirty={dirty}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="company-website" label="Website">
          <Input
            id="company-website"
            type="url"
            inputMode="url"
            placeholder="https://"
            value={form.website}
            onChange={(e) => setForm({ ...form, website: e.target.value })}
            disabled={saving}
          />
        </Field>
        <Field id="company-reply" label="Reply-to address" hint={`Where replies to emails about your decisions go. Leave it empty to use ${PRODUCT_NAME}’s address.`}>
          <Input
            id="company-reply"
            type="email"
            placeholder="you@company.com"
            value={form.replyTo}
            onChange={(e) => setForm({ ...form, replyTo: e.target.value })}
            aria-describedby="company-reply-hint"
            disabled={saving}
          />
        </Field>
      </div>
    </Section>
  );
}

/* ---------- Roles: suggestions for the Invites and New campaign forms ---------- */

function RolesSection({ me }: { me: User }) {
  const [saved, setSaved] = useState(me.roles);
  const [roles, setRoles] = useState(me.roles);
  const [draft, setDraft] = useState('');
  const { saving, save } = useSave('Roles');
  const dirty = roles.join('\n') !== saved.join('\n');

  function addRole() {
    const role = draft.trim();
    if (!role) return;
    const problem = checkRole(role);
    if (problem) {
      toast.error(problem);
      return;
    }
    if (roles.some((r) => r.toLowerCase() === role.toLowerCase())) {
      toast.error(`${role} is already in the list.`);
      return;
    }
    if (roles.length >= ROLES_MAX) {
      toast.error(`The list holds up to ${ROLES_MAX} roles.`);
      return;
    }
    setRoles((list) => [...list, role]);
    setDraft('');
  }

  async function onSave() {
    const user = await save({ roles });
    if (!user) return;
    setSaved(user.roles);
    setRoles(user.roles);
  }

  return (
    <Section title="Roles" description="Suggested when you invite candidates or create a campaign. You can still type any role." onSave={onSave} saving={saving} dirty={dirty}>
      {roles.length === 0 ? (
        <p className="text-sm text-muted-foreground">No roles yet. Add the ones you hire for.</p>
      ) : (
        <ul className="flex flex-wrap gap-1.5" aria-label="Roles">
          <AnimatePresence initial={false}>
            {roles.map((r) => (
              <motion.li key={r} layout initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={{ duration: 0.15 }}>
                <span className="inline-flex max-w-full items-center gap-1 rounded-md border bg-muted/40 py-0.5 pr-0.5 pl-2 text-sm">
                  <span className="truncate">{r}</span>
                  <Button type="button" variant="ghost" size="icon-xs" aria-label={`Remove ${r}`} disabled={saving} onClick={() => setRoles((list) => list.filter((x) => x !== r))}>
                    <X />
                  </Button>
                </span>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
      <div className="flex gap-2">
        <Label htmlFor="new-role" className="sr-only">
          New role
        </Label>
        <Input
          id="new-role"
          placeholder="Add a role, e.g. Mobile Engineer"
          value={draft}
          maxLength={ROLE_MAX_LENGTH}
          onChange={(e) => setDraft(e.target.value)}
          disabled={saving}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addRole();
            }
          }}
        />
        <Button type="button" variant="outline" onClick={addRole} disabled={saving || !draft.trim()}>
          <Plus />
          Add
        </Button>
      </div>
      {dirty && <p className="text-xs text-muted-foreground">Save to keep these changes.</p>}
    </Section>
  );
}

/* ---------- Invites: how long a new invite stays valid ---------- */

function InvitesSection({ me }: { me: User }) {
  const [saved, setSaved] = useState(me.inviteTtlDays);
  const [days, setDays] = useState(String(me.inviteTtlDays));
  const { saving, save } = useSave('Invite settings');
  const value = Number(days);
  const valid = days.trim() !== '' && Number.isInteger(value) && value >= INVITE_TTL_MIN && value <= INVITE_TTL_MAX;
  const dirty = value !== saved;

  async function onSave() {
    if (!valid) {
      toast.error(`Enter a number of days from ${INVITE_TTL_MIN} to ${INVITE_TTL_MAX}.`);
      return;
    }
    const user = await save({ inviteTtlDays: value });
    if (!user) return;
    setSaved(user.inviteTtlDays);
    setDays(String(user.inviteTtlDays));
  }

  return (
    <Section
      title="Invites"
      description="How long a candidate has to share their sessions. After this the code stops working and you can send a new invite."
      onSave={onSave}
      saving={saving}
      dirty={dirty}
    >
      <Field id="expiry" label="Invites stay valid for" hint={`Between ${INVITE_TTL_MIN} and ${INVITE_TTL_MAX} days. Applies to invites created from now on.`}>
        <div className="flex items-center gap-2">
          <Input
            id="expiry"
            type="number"
            inputMode="numeric"
            min={INVITE_TTL_MIN}
            max={INVITE_TTL_MAX}
            value={days}
            onChange={(e) => setDays(e.target.value)}
            aria-invalid={!valid}
            aria-describedby="expiry-hint"
            className="w-24 tabular-nums"
            disabled={saving}
          />
          <span className="text-sm text-muted-foreground">days</span>
        </div>
      </Field>
    </Section>
  );
}

/* ---------- Team: access is per campaign ---------- */

function TeamSection() {
  const { campaigns, loading, error } = useCampaigns();
  // Owners and admins can invite team members (src/lib/account.ts).
  const owned = campaigns.filter((c) => canAdminCampaign(c.access));
  const sharedWithMe = campaigns.length - owned.length;

  return (
    <Section
      title="Team"
      description={
        <>
          Access is given per campaign, as Viewer, Editor or Admin. Open a campaign and use &ldquo;Invite team members&rdquo;.{' '}
          <Link href="/dashboard/campaigns" className="text-foreground underline underline-offset-4">
            Go to Campaigns
          </Link>
        </>
      }
    >
      {loading ? (
        <div className="space-y-2">
          <Skeleton className="h-12 rounded-lg" />
          <Skeleton className="h-12 rounded-lg" />
        </div>
      ) : error ? (
        <p className="text-sm text-muted-foreground">Your campaigns couldn’t be loaded. Reload the page to try again.</p>
      ) : owned.length === 0 ? (
        <div className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
          <p>You don’t own or administer any campaigns yet. Once you create one, you can invite team members from its page.</p>
          <Button asChild size="sm" variant="outline" className="mt-3">
            <Link href="/dashboard/campaigns/new">New campaign</Link>
          </Button>
        </div>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            You can invite team members to {plural(owned.length, 'campaign')}. On its page, enter a teammate’s email and role under &ldquo;Invite team
            members&rdquo;; they get a link and join once they sign in with that address.
          </p>
          <ul className="divide-y rounded-lg border">
            {owned.map((c) => (
              <li key={c.id}>
                <Link href={`/dashboard/campaigns/${c.id}`} className="group flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-muted/50">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{c.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">{c.role}</span>
                  </span>
                  <CampaignStatusBadge status={c.status} />
                  <span className="hidden items-center gap-1 text-xs text-muted-foreground group-hover:text-foreground sm:inline-flex">
                    Open to share
                    <ArrowRight className="size-3" aria-hidden />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      {!loading && !error && sharedWithMe > 0 && (
        <p className="text-xs text-muted-foreground">
          {plural(sharedWithMe, 'campaign')} {sharedWithMe === 1 ? 'was' : 'were'} shared with you as a viewer or editor; only their owners and admins can invite others.
        </p>
      )}
    </Section>
  );
}

function SettingsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading settings">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="grid gap-4 border-b py-6 last:border-0 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-8">
          <div className="space-y-2">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-3 w-48 max-w-full" />
          </div>
          <div className="space-y-3">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="ml-auto h-8 w-16" />
          </div>
        </div>
      ))}
    </div>
  );
}

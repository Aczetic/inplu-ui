'use client';

import { Plus, Trash2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { EMAIL_RE } from './invite-parse';
import { FadeIn } from './motion';
import { PageHeader } from './page-header';
import { initials } from './status';

type Member = { name: string; email: string; role: 'Owner' | 'Admin' | 'Reviewer'; pending?: boolean };

const saved = (what: string) => toast.success(`${what} saved`);

function Section({ title, description, children, onSave, saveLabel = 'Save' }: { title: string; description: string; children: React.ReactNode; onSave?: () => void; saveLabel?: string }) {
  return (
    <section className="grid gap-4 border-b py-6 last:border-0 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-8">
      <div>
        <h2 className="text-sm font-medium">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      <form
        className="min-w-0 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          onSave?.();
        }}
      >
        {children}
        {onSave && (
          <div className="flex justify-end">
            <Button type="submit" size="sm">
              {saveLabel}
            </Button>
          </div>
        )}
      </form>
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
  const [company, setCompany] = useState({ name: 'Acme Hiring', website: 'https://acme.example', replyTo: 'hiring@acme.example' });
  const [members, setMembers] = useState<Member[]>([
    { name: 'Priya Natarajan', email: 'priya@acme.example', role: 'Owner' },
    { name: 'Tom Becker', email: 'tom@acme.example', role: 'Admin' },
    { name: 'Lena Okafor', email: 'lena@acme.example', role: 'Reviewer' },
  ]);
  const [newMember, setNewMember] = useState('');
  const [newRole, setNewRole] = useState<Member['role']>('Reviewer');
  const [roles, setRoles] = useState(['Backend Engineer', 'Frontend Engineer', 'Full-stack Engineer', 'Platform Engineer', 'Data Engineer']);
  const [roleDraft, setRoleDraft] = useState('');
  const [expiry, setExpiry] = useState('14');
  const [notify, setNotify] = useState({ email: 'hiring@acme.example', reportReady: true, problems: true, digest: false });

  function inviteTeammate() {
    const email = newMember.trim().toLowerCase();
    if (!EMAIL_RE.test(email)) {
      toast.error('Enter a valid email address.');
      return;
    }
    if (members.some((m) => m.email === email)) {
      toast.error(`${email} is already on the team.`);
      return;
    }
    setMembers((m) => [...m, { name: email.split('@')[0], email, role: newRole, pending: true }]);
    setNewMember('');
    toast.success(`Invitation sent to ${email}`);
  }

  function addRole() {
    const r = roleDraft.trim();
    if (!r) return;
    if (roles.some((x) => x.toLowerCase() === r.toLowerCase())) {
      toast.error(`${r} is already in the list.`);
      return;
    }
    setRoles((list) => [...list, r]);
    setRoleDraft('');
  }

  const expiryNum = Number(expiry);
  const expiryValid = Number.isInteger(expiryNum) && expiryNum >= 1 && expiryNum <= 60;

  return (
    <FadeIn className="space-y-2">
      <PageHeader title="Settings" description="Your company, your team and how invites behave." />

      <div className="mt-4 rounded-xl border bg-card px-4 sm:px-6">
        <Section title="Company profile" description="Shown to candidates in their invite email and on the downloads page." onSave={() => saved('Company profile')}>
          <Field id="company-name" label="Company name">
            <Input id="company-name" value={company.name} onChange={(e) => setCompany({ ...company, name: e.target.value })} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="company-website" label="Website">
              <Input id="company-website" type="url" value={company.website} onChange={(e) => setCompany({ ...company, website: e.target.value })} />
            </Field>
            <Field id="company-reply" label="Reply-to address" hint="Where candidates' replies to the invite email go.">
              <Input id="company-reply" type="email" value={company.replyTo} onChange={(e) => setCompany({ ...company, replyTo: e.target.value })} aria-describedby="company-reply-hint" />
            </Field>
          </div>
        </Section>

        <Section title="Team members" description="People who can see candidates and reports. Reviewers can read reports but not send or revoke invites.">
          <ul className="divide-y rounded-lg border">
            <AnimatePresence initial={false}>
              {members.map((m) => (
                <motion.li
                  key={m.email}
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.18 }}
                  className="flex items-center gap-3 overflow-hidden px-3 py-2.5"
                >
                  <Avatar className="size-8">
                    <AvatarFallback className="text-xs">{initials(m.name)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {m.name}
                      {m.pending && <span className="ml-2 text-xs font-normal text-muted-foreground">Invitation sent</span>}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{m.email}</p>
                  </div>
                  <span className="hidden text-xs text-muted-foreground sm:inline">{m.role}</span>
                  {m.role !== 'Owner' ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Remove ${m.name}`}
                      onClick={() => {
                        setMembers((list) => list.filter((x) => x.email !== m.email));
                        toast.success(`${m.name} removed from the team`);
                      }}
                    >
                      <Trash2 />
                    </Button>
                  ) : (
                    <span className="size-7" aria-hidden />
                  )}
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Label htmlFor="teammate-email" className="sr-only">
              Teammate&rsquo;s email
            </Label>
            <Input
              id="teammate-email"
              type="email"
              placeholder="teammate@acme.example"
              value={newMember}
              onChange={(e) => setNewMember(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  inviteTeammate();
                }
              }}
            />
            <div className="flex gap-2">
              <Select value={newRole} onValueChange={(v) => setNewRole(v as Member['role'])}>
                <SelectTrigger className="flex-1 sm:w-32" aria-label="Teammate role">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Admin">Admin</SelectItem>
                  <SelectItem value="Reviewer">Reviewer</SelectItem>
                </SelectContent>
              </Select>
              <Button type="button" variant="outline" onClick={inviteTeammate}>
                <Plus />
                Invite
              </Button>
            </div>
          </div>
        </Section>

        <Section title="Roles" description="Suggested when you invite candidates. You can still type any role." onSave={() => saved('Roles')}>
          <ul className="flex flex-wrap gap-1.5" aria-label="Roles">
            <AnimatePresence initial={false}>
              {roles.map((r) => (
                <motion.li key={r} layout initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={{ duration: 0.15 }}>
                  <span className="inline-flex items-center gap-1 rounded-md border bg-muted/40 py-0.5 pr-0.5 pl-2 text-sm">
                    {r}
                    <Button type="button" variant="ghost" size="icon-xs" aria-label={`Remove ${r}`} onClick={() => setRoles((list) => list.filter((x) => x !== r))}>
                      <X />
                    </Button>
                  </span>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          <div className="flex gap-2">
            <Label htmlFor="new-role" className="sr-only">
              New role
            </Label>
            <Input
              id="new-role"
              placeholder="Add a role, e.g. Mobile Engineer"
              value={roleDraft}
              onChange={(e) => setRoleDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addRole();
                }
              }}
            />
            <Button type="button" variant="outline" onClick={addRole}>
              <Plus />
              Add
            </Button>
          </div>
        </Section>

        <Section
          title="Invites"
          description="How long a candidate has to share their sessions. After this the code stops working and you can send a new invite."
          onSave={() => (expiryValid ? saved('Invite settings') : toast.error('Enter a number of days from 1 to 60.'))}
        >
          <Field id="expiry" label="Invites expire after" hint="Between 1 and 60 days. Applies to invites sent from now on.">
            <div className="flex items-center gap-2">
              <Input
                id="expiry"
                type="number"
                inputMode="numeric"
                min={1}
                max={60}
                value={expiry}
                onChange={(e) => setExpiry(e.target.value)}
                aria-invalid={!expiryValid}
                aria-describedby="expiry-hint"
                className="w-24 tabular-nums"
              />
              <span className="text-sm text-muted-foreground">days</span>
            </div>
          </Field>
        </Section>

        <Section title="Notifications" description="Emails about your candidates. Only events and scores, never what candidates typed." onSave={() => saved('Notification settings')}>
          <Field id="notify-email" label="Send notifications to">
            <Input id="notify-email" type="email" value={notify.email} onChange={(e) => setNotify({ ...notify, email: e.target.value })} />
          </Field>
          <div className="divide-y rounded-lg border">
            {(
              [
                ['reportReady', 'A report is ready', 'One email per candidate when their analysis finishes.'],
                ['problems', 'Something needs attention', 'A report fails, or a candidate typed a secret or worked outside the project.'],
                ['digest', 'Weekly summary', 'Monday morning: invites sent, reports ready and anything still open.'],
              ] as const
            ).map(([key, label, hint]) => (
              <div key={key} className="flex items-start justify-between gap-4 px-3 py-3">
                <div>
                  <Label htmlFor={`notify-${key}`} className="text-sm">
                    {label}
                  </Label>
                  <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>
                </div>
                <Switch id={`notify-${key}`} checked={notify[key]} onCheckedChange={(v) => setNotify({ ...notify, [key]: v })} />
              </div>
            ))}
          </div>
        </Section>
      </div>
    </FadeIn>
  );
}

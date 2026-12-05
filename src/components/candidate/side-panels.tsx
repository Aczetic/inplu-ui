'use client';

// Side column: the activity timeline and the invite's details.
import { cn } from 'cn';
import { AnimatePresence, motion } from 'motion/react';
import { Panel } from '@/components/dashboard/page-header';
import type { Stage } from '@/lib/stage';
import type { ActivityEvent, InviteDetail } from '@/lib/types';
import { describeEvent, formatDate } from '@/lib/wording';
import { TimeAgo } from './shared';

// Newest first, so live changes land at the top.
export function Timeline({ events }: { events: ActivityEvent[] }) {
  const ordered = [...events].sort((a, b) => Number(b.id) - Number(a.id));
  return (
    <Panel title="Activity">
      {ordered.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">Nothing has happened yet.</p>
      ) : (
        <ol className="relative px-4 py-3">
          <AnimatePresence initial={false}>
            {ordered.map((e, i) => {
              const d = describeEvent(e);
              const last = i === ordered.length - 1;
              return (
                <motion.li
                  key={e.id}
                  layout="position"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, ease: 'easeOut' }}
                  className="relative flex gap-3 pb-4 last:pb-0"
                >
                  {!last && <span className="absolute top-3 bottom-0 left-[3.5px] w-px bg-border" aria-hidden />}
                  <span
                    className={cn('relative mt-1.5 size-2 shrink-0 rounded-full ring-4 ring-card', d.problem ? 'bg-danger' : 'bg-muted-foreground/50')}
                    aria-hidden
                  />
                  <div className="min-w-0 flex-1">
                    <p className={cn('text-sm leading-snug', d.problem && 'text-danger')}>
                      {d.problem && <span className="sr-only">Problem: </span>}
                      {d.text}
                    </p>
                    {d.meta && <p className={cn('text-xs', d.problem ? 'text-danger/80' : 'text-muted-foreground')}>{d.meta}</p>}
                    <TimeAgo iso={e.at} className="text-xs text-muted-foreground" />
                  </div>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ol>
      )}
    </Panel>
  );
}

export function InviteDetails({ invite, stage }: { invite: InviteDetail; stage: Stage }) {
  const completed = invite.status === 'completed' || Boolean(invite.completedAt);
  let expires = formatDate(invite.expiresAt);
  if (completed) expires = 'Not needed: sessions submitted';
  else if (stage.key === 'expired') expires = `Expired ${formatDate(invite.expiresAt)}`;
  else if (invite.status === 'revoked') expires = 'Not needed: revoked';

  return (
    <Panel title="Invite">
      <dl className="divide-y text-sm">
        <Row label="Code">
          <code className="font-mono text-xs">{invite.code}</code>
        </Row>
        <Row label="Created">
          {formatDate(invite.createdAt)} <span className="text-muted-foreground">(<TimeAgo iso={invite.createdAt} />)</span>
        </Row>
        <Row label="Expires">{expires}</Row>
        {invite.completedAt && <Row label="Submitted">{formatDate(invite.completedAt)}</Row>}
        {invite.revokedAt && <Row label="Revoked">{formatDate(invite.revokedAt)}</Row>}
        <Row label="Consent">
          {invite.consents.length === 0 ? (
            <span className="text-muted-foreground">Terms not accepted yet</span>
          ) : (
            <ul className="space-y-1">
              {invite.consents.map((c, i) => (
                <li key={i}>
                  <span>Terms {c.termsVersion}</span>
                  <span className="block text-xs text-muted-foreground">
                    Accepted {formatDate(c.acceptedAt)} · {c.pluginVersion ? `plugin ${c.pluginVersion}` : 'plugin version unknown'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Row>
      </dl>
    </Panel>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[88px_minmax(0,1fr)] gap-3 px-4 py-2.5">
      <dt className="text-xs leading-5 text-muted-foreground">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

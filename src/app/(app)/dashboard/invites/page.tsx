import type { Metadata } from 'next';
import { Invites } from '@/components/dashboard/invites';

export const metadata: Metadata = { title: 'Invites' };

export default function InvitesPage() {
  return <Invites />;
}

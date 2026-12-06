import { LIVE_DATA } from '@/lib/live/mode';
import { Activity, BookOpenCheck, BriefcaseBusiness, LayoutGrid, Mail, Settings, Users, type LucideIcon } from 'lucide-react';

export type NavItem = { href: string; label: string; icon: LucideIcon };

export const NAV: NavItem[] = [
  { href: '/dashboard', label: 'Overview', icon: LayoutGrid },
  { href: '/dashboard/campaigns', label: 'Campaigns', icon: BriefcaseBusiness },
  { href: '/dashboard/candidates', label: 'Candidates', icon: Users },
  { href: '/dashboard/invites', label: 'Invites', icon: Mail },
  { href: '/dashboard/activity', label: 'Activity', icon: Activity },
  { href: '/dashboard/rubric', label: 'Rubric', icon: BookOpenCheck },
  // Hidden with live data until the settings page saves to the backend (it's still a mock-up).
  ...(LIVE_DATA ? [] : [{ href: '/dashboard/settings', label: 'Settings', icon: Settings }]),
];

export function activeNav(pathname: string): NavItem | undefined {
  if (pathname === '/dashboard') return NAV[0];
  return NAV.slice(1).find((n) => pathname === n.href || pathname.startsWith(n.href + '/'));
}

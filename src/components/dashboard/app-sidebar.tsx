'use client';

import { ChevronsUpDown, LogOut, Settings } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Suspense } from 'react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from '@/components/ui/sidebar';
import { Skeleton } from '@/components/ui/skeleton';
import { signOut } from '@/lib/auth';
import { PRODUCT_NAME } from '@/lib/brand';
import { inviteStage } from '@/lib/stage';
import { activeNav, NAV } from './nav';
import { useInvites, useMe } from './use-data';
import { LIVE_DATA } from '@/lib/live/mode';
import { WordmarkGlyph } from './wordmark';

// "Ana Lima" -> "AL"; falls back to the email's first letter.
function initials(name: string, email: string) {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]);
  return (letters.join('') || email[0] || '?').toUpperCase();
}

function NavLinks({ activeHref }: { activeHref?: string }) {
  const { setOpenMobile } = useSidebar();
  const { invites } = useInvites();
  const inProgress = invites.filter((i) => ['opened', 'accepted', 'shared', 'submitted', 'analysing'].includes(inviteStage(i).key)).length;

  return (
    <SidebarMenu>
      {NAV.map((item) => {
        const active = item.href === activeHref;
        return (
          <SidebarMenuItem key={item.href}>
            <SidebarMenuButton asChild isActive={active} tooltip={item.label}>
              <Link href={item.href} aria-current={active ? 'page' : undefined} onClick={() => setOpenMobile(false)}>
                <item.icon />
                <span>{item.label}</span>
              </Link>
            </SidebarMenuButton>
            {item.href === '/dashboard/candidates' && invites.length > 0 && (
              <SidebarMenuBadge className="tabular-nums" title={`${inProgress} in progress`}>
                {invites.length}
              </SidebarMenuBadge>
            )}
          </SidebarMenuItem>
        );
      })}
    </SidebarMenu>
  );
}

function ActiveNavLinks() {
  const pathname = usePathname();
  return <NavLinks activeHref={activeNav(pathname)?.href} />;
}

function UserMenu() {
  const { isMobile } = useSidebar();
  const router = useRouter();
  const { me, loading } = useMe();

  // Clears the session cookie (nothing to clear with the mock), then goes to /login. refresh() drops
  // the dashboard pages the router kept, so Back can't show them without signing in again.
  async function onSignOut() {
    await signOut();
    router.replace('/login');
    router.refresh();
  }

  // The account's name and email; placeholders while they load (or if they couldn't be loaded).
  const who = me ? (
    <>
      <span className="truncate font-medium">{me.name || me.email}</span>
      <span className="truncate text-xs text-muted-foreground">{me.name ? me.email : me.company}</span>
    </>
  ) : loading ? (
    <>
      <Skeleton className="h-3.5 w-24" />
      <Skeleton className="mt-1 h-3 w-32" />
    </>
  ) : (
    <span className="truncate font-medium">Your account</span>
  );

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton size="lg" className="data-[state=open]:bg-sidebar-accent">
              <Avatar className="size-8 rounded-lg">
                <AvatarFallback className="rounded-lg bg-sidebar-accent text-xs font-medium">{me ? initials(me.name, me.email) : ''}</AvatarFallback>
              </Avatar>
              <div className="grid flex-1 text-left text-sm leading-tight">{who}</div>
              <ChevronsUpDown className="ml-auto size-4 text-muted-foreground" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="min-w-56" side={isMobile ? 'top' : 'right'} align="end" sideOffset={6}>
            {me && (
              <>
                <DropdownMenuLabel className="font-normal">
                  <div className="truncate text-sm font-medium">{me.name || me.email}</div>
                  <div className="truncate text-xs text-muted-foreground">{me.email}</div>
                  {me.company && <div className="truncate text-xs text-muted-foreground">{me.company}</div>}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
              </>
            )}
            {/* Hidden with live data until the settings page saves to the backend. */}
            {!LIVE_DATA && (
              <DropdownMenuItem asChild>
                <Link href="/dashboard/settings">
                  <Settings />
                  Settings
                </Link>
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onSelect={onSignOut}>
              <LogOut />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

export function AppSidebar() {
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild tooltip="Overview">
              <Link href="/dashboard">
                <WordmarkGlyph className="size-8 rounded-lg" />
                <div className="grid flex-1 text-left leading-tight">
                  <span className="truncate font-semibold tracking-tight">{PRODUCT_NAME}</span>
                  <span className="truncate text-xs text-muted-foreground">Hiring dashboard</span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <Suspense fallback={<NavLinks />}>
              <ActiveNavLinks />
            </Suspense>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <UserMenu />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

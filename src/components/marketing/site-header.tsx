'use client';

import { Menu, X } from 'lucide-react';
import Link from 'next/link';
import { DEMO_HREF, NAV_LINKS } from '@/components/marketing/nav-links';
import { Wordmark } from '@/components/marketing/wordmark';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';

export function SiteHeader() {
  return (
    // Near-opaque, so it never turns grey over the dark panels further down the page.
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4 sm:px-6">
        {/* On touch screens every control in the header is a 44 px target; the extra height is padding. */}
        <Wordmark className="pointer-coarse:py-2" />
        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-md px-2.5 py-1.5 text-sm whitespace-nowrap text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1.5">
          <div className="flex pointer-coarse:[&>button]:size-11">
            <ThemeToggle />
          </div>
          <Button asChild variant="ghost" className="hidden sm:inline-flex pointer-coarse:h-11">
            <Link href="/login">Sign in</Link>
          </Button>
          <Button asChild className="hidden sm:inline-flex pointer-coarse:h-11">
            <Link href={DEMO_HREF}>Book a demo</Link>
          </Button>
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden pointer-coarse:size-11" aria-label="Open menu">
                <Menu />
              </Button>
            </SheetTrigger>
            {/* Scrolls when it is taller than the window (a phone held sideways), so the last button is reachable. */}
            <SheetContent side="right" className="w-72 overflow-y-auto overscroll-contain pb-4" showCloseButton={false}>
              {/* Our own close button, a 44 px target like the rest of the menu. */}
              <SheetHeader className="flex-row items-center justify-between py-2 pr-2">
                <SheetTitle>Menu</SheetTitle>
                <SheetClose asChild>
                  <Button variant="ghost" size="icon" className="size-11" aria-label="Close menu">
                    <X />
                  </Button>
                </SheetClose>
              </SheetHeader>
              <nav aria-label="Mobile" className="flex flex-col px-4">
                {NAV_LINKS.map((link) => (
                  <SheetClose asChild key={link.href}>
                    <Link href={link.href} className="border-b py-3.5 text-sm">
                      {link.label}
                    </Link>
                  </SheetClose>
                ))}
              </nav>
              <div className="mt-2 flex flex-col gap-2 px-4">
                <SheetClose asChild>
                  <Button asChild size="lg" className="h-11">
                    <Link href={DEMO_HREF}>Book a demo</Link>
                  </Button>
                </SheetClose>
                <SheetClose asChild>
                  <Button asChild size="lg" variant="outline" className="h-11">
                    <Link href="/login">Sign in</Link>
                  </Button>
                </SheetClose>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}

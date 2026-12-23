import Link from 'next/link';
import { NAV_LINKS } from '@/components/marketing/nav-links';
import { Wordmark } from '@/components/marketing/wordmark';
import { PRODUCT_NAME, CONTACT_EMAIL, LINKEDIN_URL } from '@/lib/brand';

export function SiteFooter() {
  return (
    <footer className="border-t">
      {/* The link columns take the width they need and sit at the right, so the last one ends at the container's edge. */}
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1fr_auto_auto] md:gap-x-16 lg:gap-x-24">
        <div className="space-y-3">
          <Wordmark className="pointer-coarse:py-2" />
          <p className="max-w-xs text-sm text-muted-foreground">
            We help companies hire by looking at real work candidates have already done with AI, and build the rounds that follow from it.
          </p>
        </div>
        <FooterColumn title="Product" links={NAV_LINKS} />
        <FooterColumn
          title="Get started"
          links={[
            { href: '/start', label: 'Downloads' },
            { href: '/status', label: 'Check your status' },
            { href: '/login', label: 'Sign in' },
            { href: `mailto:${CONTACT_EMAIL}`, label: 'Contact us' },
            { href: LINKEDIN_URL, label: 'LinkedIn' },
          ]}
        />
      </div>
      <div className="mx-auto max-w-6xl px-4 pb-10 text-xs text-muted-foreground sm:px-6">© {PRODUCT_NAME}</div>
    </footer>
  );
}

function FooterColumn({ title, links }: { title: string; links: { href: string; label: string }[] }) {
  return (
    <div>
      <h2 className="text-sm font-medium text-muted-foreground">{title}</h2>
      {/* On touch screens each link is a 44 px row (the height is padding, the text stays the same size). */}
      <ul className="mt-3 space-y-2 text-sm pointer-coarse:mt-1 pointer-coarse:space-y-0">
        {links.map((link) => (
          <li key={link.href}>
            {link.href.startsWith('mailto:') || link.href.startsWith('https:') ? (
              <a href={link.href} className="inline-block hover:underline hover:underline-offset-4 pointer-coarse:min-w-11 pointer-coarse:py-3" {...(link.href.startsWith('https:') && { target: '_blank', rel: 'noreferrer' })}>
                {link.label}
              </a>
            ) : (
              <Link href={link.href} className="inline-block hover:underline hover:underline-offset-4 pointer-coarse:min-w-11 pointer-coarse:py-3">
                {link.label}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

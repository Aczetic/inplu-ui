import Link from 'next/link';
import { NAV_LINKS } from '@/components/marketing/nav-links';
import { Wordmark } from '@/components/marketing/wordmark';
import { PRODUCT_NAME, CONTACT_EMAIL, LINKEDIN_URL } from '@/lib/brand';

export function SiteFooter() {
  return (
    <footer className="border-t">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr]">
        <div className="space-y-3">
          <Wordmark />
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
      <ul className="mt-3 space-y-2 text-sm">
        {links.map((link) => (
          <li key={link.href}>
            {link.href.startsWith('mailto:') || link.href.startsWith('https:') ? (
              <a href={link.href} className="hover:underline hover:underline-offset-4" {...(link.href.startsWith('https:') && { target: '_blank', rel: 'noreferrer' })}>
                {link.label}
              </a>
            ) : (
              <Link href={link.href} className="hover:underline hover:underline-offset-4">
                {link.label}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

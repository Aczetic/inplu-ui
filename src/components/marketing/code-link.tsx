'use client';

// A link that carries the invite code (?code=…) from the current URL to the next page, so the candidate never
// has to paste it again. Without a code it carries the campaign instead (?c=…, from the careers-page link), so
// the downloads page can offer the campaign's email form; once the code is known the campaign isn't needed.
// Reading the URL happens inside Suspense, which keeps the page static; until then the link renders bare.
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, type ComponentProps } from 'react';

type CodeLinkProps = Omit<ComponentProps<typeof Link>, 'href'> & { href: string };

export function CodeLink(props: CodeLinkProps) {
  return (
    <Suspense fallback={<Link {...props} />}>
      <LinkWithCode {...props} />
    </Suspense>
  );
}

function LinkWithCode({ href, ...rest }: CodeLinkProps) {
  const params = useSearchParams();
  const code = params.get('code');
  const campaign = params.get('c');
  const query = code ? `?code=${encodeURIComponent(code)}` : campaign ? `?c=${encodeURIComponent(campaign)}` : '';
  return <Link href={`${href}${query}`} {...rest} />;
}

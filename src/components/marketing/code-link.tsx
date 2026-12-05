'use client';

// A link that carries the invite code (?code=…) from the current URL to the next page, so the candidate
// never has to paste it again. Reading the URL happens inside Suspense, which keeps the page static;
// until then the link renders without the code.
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
  const code = useSearchParams().get('code');
  return <Link href={code ? `${href}?code=${encodeURIComponent(code)}` : href} {...rest} />;
}

import Link from 'next/link';
import { MobileMenu } from '@/components/site/MobileMenu';

export const NAV_LINKS = [
  { href: '/#modules', label: 'Product' },
  { href: '/#method', label: 'Method' },
  { href: '/example', label: 'Sample report' },
  { href: '/history', label: 'My audits' },
] as const;

export function SiteHeader() {
  return (
    <header className="si-nav no-print">
      <div className="si-wrap si-nav-in">
        <Link href="/" className="si-wm" aria-label="Shelf Index home">
          {/* Crayon logo A (approved 15 Dec 2026). The flat logo stays as the reference asset. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="si-lgo" src="/brand/logo-crayon-a.svg" alt="" width={76} height={76} />
          <span>Shelf Index</span>
        </Link>
        <nav aria-label="Main" className="si-mid">
          {NAV_LINKS.map((link) => (
            <Link key={link.href} href={link.href}>
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="si-end">
          <Link href="/#start" className="tlk si-run">
            Run an audit
          </Link>
          <MobileMenu />
        </div>
      </div>
    </header>
  );
}

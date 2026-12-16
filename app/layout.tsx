import type { Metadata } from 'next';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { PointerField } from '@/components/site/PointerField';
import './globals.css';

// Inter Tight (SIL Open Font License, see app/fonts/OFL-InterTight.txt), self-hosted so the build and the page make no font request to a third party.
const interTight = localFont({ src: './fonts/InterTight-latin-wght.woff2', display: 'swap', variable: '--font-inter-tight', weight: '100 900' });

export const metadata: Metadata = {
  title: { default: 'Shelf Index', template: '%s | Shelf Index' },
  description:
    'What do people say about your brand, what does AI say about it, and where is the gap? A free, evidence-backed brand audit.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={interTight.variable}>
      <body className="min-h-screen antialiased">
        <a href="#content" className="si-skip">
          Skip to content
        </a>
        <PointerField />
        <SiteHeader />
        <main id="content">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}

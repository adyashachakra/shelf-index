import type { ReactNode } from 'react';
export default function Link({ href, children, className, onClick }: { href: string; children?: ReactNode; className?: string; onClick?: () => void }) {
  return (
    <a href={href} className={className} onClick={onClick}>
      {children}
    </a>
  );
}

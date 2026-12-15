'use client';

import { useEffect, useRef, useState } from 'react';

/** The app's module tabs: a sticky row of section links. The section in view is marked aria-current. */
export function ReportTabs({ items }: { items: { href: string; label: string }[] }) {
  const [active, setActive] = useState(items[0]?.href ?? '');
  const bar = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const targets = items
      .map((i) => document.getElementById(i.href.slice(1)))
      .filter((el): el is HTMLElement => el !== null);
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(`#${visible[0].target.id}`);
      },
      { rootMargin: '-140px 0px -55% 0px' },
    );
    targets.forEach((t) => io.observe(t));
    return () => io.disconnect();
  }, [items]);
  useEffect(() => {
    const link = bar.current?.querySelector<HTMLElement>('[aria-current="true"]');
    if (link && bar.current) {
      const b = bar.current.getBoundingClientRect();
      const l = link.getBoundingClientRect();
      if (l.left < b.left || l.right > b.right) bar.current.scrollBy({ left: l.left - b.left - 24, behavior: 'smooth' });
    }
  }, [active]);
  return (
    <nav ref={bar} aria-label="Report sections" className="si-tabs no-print">
      <div className="si-wrap si-tabs-in">
        {items.map((entry) => (
          <a key={entry.href} href={entry.href} aria-current={active === entry.href ? 'true' : undefined}>
            {entry.label}
          </a>
        ))}
      </div>
    </nav>
  );
}

'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { Status, type StatusKind } from './Status';

export type ModuleRow = { name: string; line: string; status: StatusKind; note?: string; href: string; reveal: ReactNode };

/** Unfolding module rows. Hover opens a row on mouse devices; on touch, a row opens while it crosses the middle of the screen. */
export function ModuleRows({ rows }: { rows: ModuleRow[] }) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (window.matchMedia('(hover: hover)').matches || !ref.current) return;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.target.classList.toggle('open', e.isIntersecting)),
      { rootMargin: '-40% 0px -40% 0px' },
    );
    ref.current.querySelectorAll('.si-row').forEach((r) => io.observe(r));
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className="si-rows">
      {rows.map((row) => (
        <div key={row.name} className="si-row">
          <Link href={row.href} className="si-rh">
            <span className="si-rn">{row.name}</span>
            <span className="si-rd">
              {row.line}
              <span className="si-rs">
                <Status kind={row.status} note={row.note} />
              </span>
            </span>
          </Link>
          <div className="si-rx">
            <div>
              <div className="si-rxin grain-soft">{row.reveal}</div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

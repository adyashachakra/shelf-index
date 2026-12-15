'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

const ITEMS = [
  { href: '/#modules', label: 'Product' },
  { href: '/#method', label: 'Method' },
  { href: '/example', label: 'Sample report' },
  { href: '/#start', label: 'Run an audit' },
  { href: '/privacy', label: 'Privacy and data' },
];

/** The full-screen menu used below 760px. Escape, Close or any item closes it; focus returns to the button. */
export function MobileMenu() {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement | null>(null);
  const panel = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const first = panel.current?.querySelector<HTMLElement>('button, a');
    first?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
      if (event.key === 'Tab' && panel.current) {
        const items = [...panel.current.querySelectorAll<HTMLElement>('button, a')];
        const firstItem = items[0];
        const lastItem = items[items.length - 1];
        if (event.shiftKey && document.activeElement === firstItem) {
          event.preventDefault();
          lastItem.focus();
        } else if (!event.shiftKey && document.activeElement === lastItem) {
          event.preventDefault();
          firstItem.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open]);

  function close() {
    setOpen(false);
    opener.current?.focus();
  }

  return (
    <>
      <button ref={opener} type="button" className="si-menu-btn" aria-expanded={open} aria-controls="si-menu" onClick={() => setOpen(true)}>
        Menu
      </button>
      {open ? (
        <div id="si-menu" ref={panel} className="si-drawer grain" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="si-drawer-top">
            <span className="si-drawer-wm">Shelf Index</span>
            <button type="button" className="tlk" onClick={close}>
              Close
            </button>
          </div>
          <nav aria-label="Menu">
            {ITEMS.map((item) => (
              <Link key={item.href} href={item.href} onClick={() => setOpen(false)}>
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      ) : null}
    </>
  );
}

'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const ITEMS = [
  { href: '/#modules', label: 'Product' },
  { href: '/#method', label: 'Method' },
  { href: '/example', label: 'Sample report' },
  { href: '/history', label: 'My audits' },
  { href: '/#start', label: 'Run an audit' },
  { href: '/privacy', label: 'Privacy and data' },
];

/**
 * The full-screen menu used below 760px.
 *
 * It is rendered into document.body through a portal. Inside the header it sat in a box with a
 * backdrop filter, and a filter makes that box the containing block for position: fixed, so the
 * "full-screen" panel was only as tall as the header and the page showed through below it.
 *
 * While open: the page behind is inert and its scroll position is held (iOS ignores overflow: hidden
 * on body, so the body is fixed in place and restored on close). Escape, Close or any item closes it,
 * and focus returns to the Menu button.
 */
export function MobileMenu() {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const opener = useRef<HTMLButtonElement | null>(null);
  const panel = useRef<HTMLDivElement | null>(null);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    const body = document.body;
    const scrollY = window.scrollY;
    const page = [...body.children].filter((el): el is HTMLElement => el instanceof HTMLElement && el.id !== 'si-menu');
    const saved = { position: body.style.position, top: body.style.top, width: body.style.width, overflow: body.style.overflow };
    body.style.position = 'fixed';
    body.style.top = `-${scrollY}px`;
    body.style.width = '100%';
    body.style.overflow = 'hidden';
    page.forEach((el) => el.setAttribute('inert', ''));

    panel.current?.querySelector<HTMLElement>('button, a')?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      }
      if (event.key === 'Tab' && panel.current) {
        const items = [...panel.current.querySelectorAll<HTMLElement>('button, a')];
        const first = items[0];
        const last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    const onResize = () => {
      if (window.innerWidth > 760) setOpen(false);
    };
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
      page.forEach((el) => el.removeAttribute('inert'));
      body.style.position = saved.position;
      body.style.top = saved.top;
      body.style.width = saved.width;
      body.style.overflow = saved.overflow;
      window.scrollTo({ top: scrollY, behavior: 'instant' as ScrollBehavior });
    };
  }, [open]);

  function close() {
    setOpen(false);
    window.setTimeout(() => opener.current?.focus(), 0);
  }

  const drawer = (
    <div id="si-menu" ref={panel} className="si-drawer" role="dialog" aria-modal="true" aria-label="Menu">
      <div className="si-drawer-top">
        <Link href="/" className="si-drawer-wm" onClick={() => setOpen(false)}>
          Shelf Index
        </Link>
        <button type="button" className="si-drawer-close" onClick={close}>
          Close
        </button>
      </div>
      <nav aria-label="Menu" className="si-drawer-nav">
        {ITEMS.map((item) => (
          <Link key={item.href} href={item.href} onClick={() => setOpen(false)}>
            {item.label}
          </Link>
        ))}
      </nav>
      <p className="si-drawer-note">Free brand audits. Reports are kept for 7 days.</p>
    </div>
  );

  return (
    <>
      <button ref={opener} type="button" className="si-menu-btn" aria-expanded={open} aria-controls="si-menu" onClick={() => setOpen(true)}>
        Menu
      </button>
      {open && mounted ? createPortal(drawer, document.body) : null}
    </>
  );
}

'use client';

import { useEffect } from 'react';

/** Feeds the pointer position to the grain gradients (--mx, --my). Nothing renders. */
export function PointerField() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    const move = (event: PointerEvent) => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const root = document.documentElement.style;
        root.setProperty('--mx', `${Math.round((event.clientX / window.innerWidth) * 100)}%`);
        root.setProperty('--my', `${Math.round((event.clientY / window.innerHeight) * 100)}%`);
      });
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => window.removeEventListener('pointermove', move);
  }, []);
  return null;
}

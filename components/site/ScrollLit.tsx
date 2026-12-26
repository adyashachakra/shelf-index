'use client';

import { useEffect, useRef } from 'react';

/** Words light from #3A3A3A to white in reading order as the block rises (the approved scroll-lit effect). */
export function ScrollLit({ text, className }: { text: string; className?: string }) {
  const ref = useRef<HTMLHeadingElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const words = [...el.querySelectorAll<HTMLElement>('.w')];
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      words.forEach((w) => w.classList.add('lit'));
      return;
    }
    let frame = 0;
    const update = () => {
      frame = 0;
      const b = el.getBoundingClientRect();
      const q = Math.min(1, Math.max(0, (window.innerHeight * 0.85 - b.top) / (Math.max(b.height, 200) * 1.4)));
      const n = Math.round(q * words.length);
      words.forEach((w, i) => w.classList.toggle('lit', i < n));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);
  return (
    <h2 ref={ref} className={className} aria-label={text}>
      {text.split(' ').map((w, i) => (
        <span key={i} aria-hidden="true">
          <span className="w">{w}</span>{' '}
        </span>
      ))}
    </h2>
  );
}

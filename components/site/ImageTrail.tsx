'use client';

import { useEffect, useRef } from 'react';
import { EXAMPLE } from './landing-data';

const TILES: [string, string, string][] = [
  ['AI visibility', String(EXAMPLE.visibility ?? '–'), 'cob'],
  ['Perception', String(EXAMPLE.perception ?? '–'), 'butter'],
  ['Content gap', String(EXAMPLE.gap ?? '–'), 'red'],
  ['Opinions', String(EXAMPLE.opinions), 'ink'],
  ['Pages read', String(EXAMPLE.pagesRead), 'bone'],
  ['Unavailable', '0', 'hatch'],
  ['Answers counted', String(EXAMPLE.counted), 'cob'],
  ['Mentions', String(EXAMPLE.totalMentions), 'butter'],
];

/** The approved image-trail footer: example evidence tiles follow a mouse pointer. Off on touch and with reduced motion. */
export function ImageTrail() {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let last: { x: number; y: number } | null = null;
    let n = 0;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const b = el.getBoundingClientRect();
      const x = e.clientX - b.left;
      const y = e.clientY - b.top;
      if (last && Math.hypot(x - last.x, y - last.y) < 80) return;
      last = { x, y };
      const [label, value, kind] = TILES[n % TILES.length];
      const tile = document.createElement('div');
      tile.className = `si-tt si-spec si-spec-${kind}`;
      tile.setAttribute('aria-hidden', 'true');
      tile.style.left = `${x - 80}px`;
      tile.style.top = `${y - 100}px`;
      tile.style.setProperty('--r', `${((n % 5) - 2) * 4}deg`);
      tile.innerHTML = `<span>${label}</span><b>${value}</b><span>Example</span>`;
      n += 1;
      el.appendChild(tile);
      window.setTimeout(() => tile.classList.add('gone'), 700);
      window.setTimeout(() => tile.remove(), 1400);
    };
    el.addEventListener('pointermove', onMove);
    return () => el.removeEventListener('pointermove', onMove);
  }, []);
  return (
    <div ref={ref} className="si-ft">
      <p className="si-ft-h">
        Move your cursor
        <br />
        <span className="g">the evidence follows</span>
      </p>
    </div>
  );
}

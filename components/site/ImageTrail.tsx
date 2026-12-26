'use client';

import { useEffect, useRef, useState } from 'react';
import { EXAMPLE } from './landing-data';

const TILES: [string, string, string][] = [
  ['AI visibility', String(EXAMPLE.visibility ?? '–'), 'cob'],
  ['Audience perception', String(EXAMPLE.perception ?? '–'), 'butter'],
  ['Content gap, higher = worse', String(EXAMPLE.gap ?? '–'), 'red'],
  ['Counted opinions', String(EXAMPLE.opinions), 'ink'],
  ['Pages read', String(EXAMPLE.pagesRead), 'bone'],
  ['Reddit threads', '0', 'hatch'],
  ['Answers counted', String(EXAMPLE.counted), 'cob'],
  ['Recommendations', String(EXAMPLE.totalMentions), 'butter'],
];

const TILE_W = 160;
const TILE_H = Math.round((TILE_W * 4) / 3);
const STEP = 80; // px of pointer travel between tiles, as in the prototype
const MAX_LIVE = 7;
// Room for the tile's small rotation, so a rotated tile stays inside the panel too.
const PAD = 16;

/**
 * The approved image-trail footer. Each tile is placed centred on the pointer, measured against the panel's
 * own box at the moment of the move (so page scroll is accounted for), and clamped inside the panel. A new
 * tile appears for every 80px of pointer travel, then fades. Nothing moves on its own.
 *
 * Touch screens and reduced motion get a still composition of the same tiles instead.
 */
export function ImageTrail() {
  const ref = useRef<HTMLDivElement | null>(null);
  const [still, setStill] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(hover: none), (pointer: coarse), (prefers-reduced-motion: reduce)');
    const set = () => setStill(mq.matches);
    set();
    mq.addEventListener('change', set);
    return () => mq.removeEventListener('change', set);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el || still) return;
    let last: { x: number; y: number } | null = null;
    let n = 0;
    const live: HTMLElement[] = [];

    const place = (x: number, y: number) => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      const left = Math.min(Math.max(x - TILE_W / 2, PAD), Math.max(w - TILE_W - PAD, PAD));
      const top = Math.min(Math.max(y - TILE_H / 2, PAD), Math.max(h - TILE_H - PAD, PAD));
      const [label, value, kind] = TILES[n % TILES.length];
      const tile = document.createElement('div');
      tile.className = `si-tt si-spec si-spec-${kind}`;
      tile.setAttribute('aria-hidden', 'true');
      tile.style.left = `${left}px`;
      tile.style.top = `${top}px`;
      tile.style.setProperty('--r', `${((n % 5) - 2) * 4}deg`);
      tile.innerHTML = `<span>${label}</span><b>${value}</b><span>Example</span>`;
      n += 1;
      el.appendChild(tile);
      live.push(tile);
      while (live.length > MAX_LIVE) live.shift()?.remove();
      window.setTimeout(() => tile.classList.add('gone'), 700);
      window.setTimeout(() => {
        tile.remove();
        const i = live.indexOf(tile);
        if (i >= 0) live.splice(i, 1);
      }, 1400);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      const b = el.getBoundingClientRect();
      const x = e.clientX - b.left;
      const y = e.clientY - b.top;
      if (x < 0 || y < 0 || x > b.width || y > b.height) return;
      if (last === null) {
        last = { x, y };
        place(x, y);
        return;
      }
      // Fast moves leave a tile at every step along the path, so the trail keeps up with the pointer.
      const dist = Math.hypot(x - last.x, y - last.y);
      if (dist < STEP) return;
      const steps = Math.min(Math.floor(dist / STEP), 4);
      for (let i = 1; i <= steps; i += 1) {
        const t = i / steps;
        place(last.x + (x - last.x) * t, last.y + (y - last.y) * t);
      }
      last = { x, y };
    };
    const onLeave = () => {
      last = null;
    };
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerleave', onLeave);
    return () => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
      live.forEach((t) => t.remove());
    };
  }, [still]);

  return (
    <div ref={ref} className={`si-ft${still ? ' still' : ''}`}>
      {still ? (
        <div className="si-ft-still" aria-hidden="true">
          {TILES.slice(0, 5).map(([label, value, kind], i) => (
            <div key={label} className={`si-spec si-spec-${kind}`} style={{ ['--r' as string]: `${(i - 2) * 6}deg`, ['--i' as string]: i }}>
              <span>{label}</span>
              <b>{value}</b>
              <span>Example</span>
            </div>
          ))}
        </div>
      ) : null}
      <p className="si-ft-h">
        {still ? 'Every figure' : 'Move your cursor'}
        <br />
        <span className="g">{still ? 'links to its evidence' : 'the evidence follows'}</span>
      </p>
    </div>
  );
}

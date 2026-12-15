'use client';

import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';

type PointerLike = { clientX: number; clientY: number; pointerType: string; pointerId: number };
type KeyLike = { key: string; preventDefault(): void };
import { EXAMPLE } from './landing-data';

type Card = { label: string; kind: string; body: ReactNode };

function ShareBar({ compact }: { compact?: boolean }) {
  const rows = EXAMPLE.share.filter((s) => !s.audited);
  const own = EXAMPLE.share.find((s) => s.audited);
  return (
    <div className={`si-sov${compact ? ' compact' : ''}`} role="img" aria-label={`Share of brand mentions in the example: ${EXAMPLE.share.map((s) => `${s.brand} ${s.pct}%`).join(', ')}`}>
      {rows.map((s, i) => (
        <div key={s.brand} className={`si-seg s${(i % 6) + 1} grain-fine`} style={{ flexGrow: Math.max(s.n, 1) }}>
          <b>{s.pct}%</b>
          <span>{s.brand}</span>
        </div>
      ))}
      {own ? (
        <div className="si-seg own" style={{ flexGrow: Math.max(own.n, 1) }}>
          <b>{own.pct}%</b>
          <span>{own.brand}</span>
        </div>
      ) : null}
    </div>
  );
}

const CARDS: Card[] = [
  {
    label: 'Gemini answer',
    kind: 'ink',
    body: (
      <>
        <p className="sg">{EXAMPLE.firstAnswer.question}</p>
        <ol>
          {EXAMPLE.firstAnswer.brands.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ol>
        <p className="sm2">{EXAMPLE.brand} not named</p>
      </>
    ),
  },
  {
    label: 'AI visibility',
    kind: 'orange',
    body: (
      <>
        <b className="sn2">{EXAMPLE.visibility ?? '–'}</b>
        <p>
          Named in {EXAMPLE.appearances} of {EXAMPLE.counted} counted answers
        </p>
      </>
    ),
  },
  { label: 'Share of voice', kind: 'dark', body: (<><p className="sg">Who gets the mentions</p><ShareBar compact /></>) },
  {
    label: 'Perception',
    kind: 'pink',
    body: (
      <>
        <b className="sn2">{EXAMPLE.perception ?? '–'}</b>
        <p>
          {EXAMPLE.opinions} counted opinions, {EXAMPLE.sources} sources
        </p>
      </>
    ),
  },
  { label: 'Unavailable', kind: 'hatch', body: (<><b className="sq2">0 found</b><p>An empty source is shown as unavailable, never as negative</p></>) },
  {
    label: 'Content gap',
    kind: 'paper',
    body: (
      <>
        <b className="sn2">{EXAMPLE.gap ?? '–'}</b>
        <p>
          {EXAMPLE.gapMissing} of {EXAMPLE.gapItems} buyer questions not found in {EXAMPLE.pagesRead} pages
        </p>
      </>
    ),
  },
];

export { ShareBar };

/** The approved hero card swap: click, fling or keys send the front card to the back; auto every 3 s. */
export function CardSwap() {
  const [order, setOrder] = useState(CARDS.map((_, i) => i));
  const [auto, setAuto] = useState(true);
  const [leaving, setLeaving] = useState<number | null>(null);
  const [narrow, setNarrow] = useState(false);
  const stack = useRef<HTMLDivElement | null>(null);
  const hover = useRef(false);
  const drag = useRef<{ x: number; y: number; dx: number; dy: number; id: number } | null>(null);
  const busy = useRef(false);

  function send() {
    if (busy.current) return;
    busy.current = true;
    const front = order[0];
    setLeaving(front);
    window.setTimeout(() => {
      setOrder((o) => [...o.slice(1), o[0]]);
      setLeaving(null);
      busy.current = false;
    }, 420);
  }

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 760px)');
    const set = () => setNarrow(mq.matches);
    set();
    mq.addEventListener('change', set);
    return () => mq.removeEventListener('change', set);
  }, []);

  useEffect(() => {
    if (!auto || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = window.setInterval(() => {
      if (!hover.current && !drag.current && document.visibilityState === 'visible') send();
    }, 3000);
    return () => window.clearInterval(t);
  });

  const K = narrow ? 14 : 30;
  const frontLabel = CARDS[order[0]].label;

  return (
    <div
      className="si-hr2"
      onPointerEnter={() => (hover.current = true)}
      onPointerLeave={() => {
        hover.current = false;
        stack.current?.style.setProperty('--ry', '-16deg');
        stack.current?.style.setProperty('--rx', '4deg');
      }}
      onPointerMove={(e: PointerLike) => {
        if (e.pointerType !== 'mouse' || !stack.current) return;
        const b = stack.current.getBoundingClientRect();
        const x = (e.clientX - b.left) / b.width;
        const y = (e.clientY - b.top) / b.height;
        stack.current.style.setProperty('--ry', `${(x - 0.5) * 18 - 16}deg`);
        stack.current.style.setProperty('--rx', `${(0.5 - y) * 12 + 4}deg`);
      }}
    >
      <div
        ref={stack}
        className="si-swap"
        tabIndex={0}
        role="group"
        aria-roledescription="card stack"
        aria-label="Example evidence cards. Press Enter or click the front card to send it to the back."
        onKeyDown={(e: KeyLike) => {
          if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') {
            e.preventDefault();
            send();
          }
        }}
        onPointerDown={(e: PointerLike) => {
          drag.current = { x: e.clientX, y: e.clientY, dx: 0, dy: 0, id: e.pointerId };
        }}
        onPointerMove={(e: PointerLike) => {
          if (!drag.current) return;
          drag.current.dx = e.clientX - drag.current.x;
          drag.current.dy = e.clientY - drag.current.y;
          const el = stack.current?.querySelector<HTMLElement>('.si-sc.front');
          if (el) el.style.translate = `${drag.current.dx}px ${drag.current.dy}px`;
        }}
        onPointerUp={() => {
          const d = drag.current;
          drag.current = null;
          const el = stack.current?.querySelector<HTMLElement>('.si-sc.front');
          if (el) el.style.translate = '';
          if (!d) return;
          const dist = Math.hypot(d.dx, d.dy);
          if (dist < 6 || dist > 70) send();
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
      >
        {CARDS.map((card, idx) => {
          const pos = order.indexOf(idx);
          const out = leaving === idx;
          return (
            <div
              key={card.label}
              className={`si-sc si-sc-${card.kind}${card.kind === 'orange' || card.kind === 'pink' ? ' grain-fine' : ''}${pos === 0 ? ' front' : ''}${out ? ' out' : ''}`}
              aria-hidden={pos !== 0}
              style={{
                zIndex: 10 - pos,
                opacity: pos > 4 ? 0 : 1,
                transform: out ? undefined : `translate3d(${pos * K}px, ${(-pos * K * 28) / 30}px, ${-pos * 60}px)`,
              }}
            >
              {card.body}
              <span className="chip">{card.label}</span>
            </div>
          );
        })}
      </div>
      <div className="si-swapbar">
        <span className="pk" aria-live="polite">
          {frontLabel}
        </span>
        <span className="g">Example data. Click or fling the front card</span>
        <button type="button" className="tlk" aria-pressed={auto} onClick={() => setAuto((a) => !a)}>
          Auto: {auto ? 'on' : 'off'}
        </button>
      </div>
    </div>
  );
}

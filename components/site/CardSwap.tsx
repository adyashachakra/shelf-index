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

const NAMED = EXAMPLE.questions.find((q) => q.answered && q.brands.includes('Your brand') && q.brands[0] !== 'Your brand') ?? EXAMPLE.questions[0];
const SPLIT_TOTAL = EXAMPLE.split.positive + EXAMPLE.split.neutral + EXAMPLE.split.negative;

/**
 * The hero walks through one audit, card by card, so a first-time visitor sees what Shelf Index does:
 * the brand and category in, the shopper questions asked, who Gemini names, what people say, the brand's
 * own site, and where the brand sits among its competitors. Figures are the illustrative example's;
 * brands are shown by role.
 */
const CARDS: Card[] = [
  {
    label: '1 · The audit',
    kind: 'ink',
    body: (
      <>
        <dl className="si-sc-dl">
          <div>
            <dt>Brand</dt>
            <dd>Your brand (audited)</dd>
          </div>
          <div>
            <dt>Category</dt>
            <dd>Skincare &amp; Beauty</dd>
          </div>
          <div>
            <dt>Competitors</dt>
            <dd>{EXAMPLE.rivals} rivals named instead</dd>
          </div>
          <div>
            <dt>Shopper questions</dt>
            <dd>{EXAMPLE.questions.length}, never naming the brand</dd>
          </div>
        </dl>
        <p className="sm2">One audit, five sources, a few minutes</p>
      </>
    ),
  },
  {
    label: '2 · Shopper questions',
    kind: 'pink',
    body: (
      <>
        <p className="sg">Gemini is asked what shoppers ask</p>
        <ul className="si-sc-qs">
          {EXAMPLE.questions.slice(1, 4).map((q) => (
            <li key={q.id}>“{q.question}”</li>
          ))}
        </ul>
      </>
    ),
  },
  {
    label: '3 · Who gets named',
    kind: 'dark',
    body: (
      <>
        <p className="sg">“{NAMED.question}”</p>
        <ol>
          {NAMED.brands.slice(0, 3).map((b) => (
            <li key={b} className={b === 'Your brand' ? 'me' : ''}>
              {b}
            </li>
          ))}
        </ol>
        <p className="sm2">{NAMED.brands.includes('Your brand') ? (NAMED.brands[0] === 'Your brand' ? 'Named first' : 'Named, but not first') : 'Your brand not named'}</p>
      </>
    ),
  },
  {
    label: '4 · Share of voice',
    kind: 'orange',
    body: (
      <>
        <p className="sg">Your brand gets {EXAMPLE.share.find((x) => x.audited)?.pct ?? 0}% of the recommendations</p>
        <ShareBar compact />
      </>
    ),
  },
  {
    label: '5 · What people say',
    kind: 'paper',
    body: (
      <>
        <p className="sg">{SPLIT_TOTAL} counted opinions from reviews, Reddit and YouTube</p>
        <div className="si-sc-circles" aria-hidden="true">
          {(
            [
              ['pos', 'Positive', EXAMPLE.split.positive],
              ['neu', 'Neutral', EXAMPLE.split.neutral],
              ['neg', 'Negative', EXAMPLE.split.negative],
            ] as const
          ).map(([k, l, n]) => (
            <span key={k} className={`c-${k}`}>
              <i style={{ width: 18 + Math.sqrt(n / SPLIT_TOTAL) * 70, height: 18 + Math.sqrt(n / SPLIT_TOTAL) * 70 }} />
              <b>{n}</b>
              {l}
            </span>
          ))}
        </div>
      </>
    ),
  },
  {
    label: '6 · Your own site',
    kind: 'hatch',
    body: (
      <>
        <b className="sq2">
          {EXAMPLE.gapMissing} of {EXAMPLE.gapItems}
        </b>
        <p>buyer questions not answered in the {EXAMPLE.pagesRead} pages read from your site</p>
      </>
    ),
  },
  {
    label: '7 · Against competitors',
    kind: 'dark',
    body: (
      <>
        <p className="sg">Liked by people, but seen less by AI</p>
        <div className="si-sc-map" aria-hidden="true">
          <span className="ax-x">Named by AI →</span>
          <span className="ax-y">Liked →</span>
          {EXAMPLE.map.map((p) => (
            <span key={p.name} className={p.audited ? 'me' : ''} style={{ left: `${6 + p.x * 0.86}%`, top: `${90 - p.y * 0.8}%` }}>
              <i />
              {p.name}
            </span>
          ))}
        </div>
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
        <span className="g">Illustrative example, brands shown by role. Click or fling the front card</span>
        <button type="button" className="tlk" aria-pressed={auto} onClick={() => setAuto((a) => !a)}>
          Auto: {auto ? 'on' : 'off'}
        </button>
      </div>
    </div>
  );
}

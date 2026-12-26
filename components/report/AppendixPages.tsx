'use client';

import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import type { AppendixItem } from './ReportPages';

/**
 * The evidence appendix, laid out on whole A4 sheets after the 12-page report.
 *
 * Items are measured in a hidden sheet of the printed width (194 mm, the page inside its frame), then placed
 * greedily: an item that does not fit on the current sheet moves, whole, to the next one, and a section label
 * always stays with the item after it. Each sheet is a separate page with its own header, footer, margins and
 * frame, so nothing runs across a page boundary. Until measured (server render, no script), the items sit on
 * one growing sheet so nothing is hidden.
 */
export function AppendixPages({
  items,
  brand,
  footer,
  show,
}: {
  items: AppendixItem[];
  brand: string;
  footer: ReactNode;
  show: boolean;
}) {
  const [sheets, setSheets] = useState<{ idx: number[]; grow: boolean }[] | null>(null);
  const measure = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    const run = () => {
      const root = measure.current;
      if (!root || cancelled) return;
      const firstBody = root.querySelector<HTMLElement>('[data-m="first"] .apx-body');
      const nextBody = root.querySelector<HTMLElement>('[data-m="next"] .apx-body');
      const list = root.querySelector<HTMLElement>('[data-m="items"]');
      if (!firstBody || !nextBody || !list) return;
      const gap = parseFloat(getComputedStyle(list).rowGap || '0') || 0;
      const heights = [...list.children].map((el) => (el as HTMLElement).getBoundingClientRect().height);
      const caps = [firstBody.clientHeight, nextBody.clientHeight];
      const out: { idx: number[]; grow: boolean }[] = [];
      let cur: number[] = [];
      let used = 0;
      const cap = () => caps[out.length === 0 ? 0 : 1];
      for (let i = 0; i < items.length; i += 1) {
        // A label is placed together with the item that follows it.
        const group = items[i].heading && i + 1 < items.length ? [i, i + 1] : [i];
        const need = group.reduce((s, j, k) => s + heights[j] + (k > 0 ? gap : 0), 0) + (cur.length ? gap : 0);
        if (cur.length && used + need > cap()) {
          out.push({ idx: cur, grow: used > cap() });
          cur = [];
          used = 0;
        }
        used += group.reduce((s, j, k) => s + heights[j] + (k > 0 ? gap : 0), 0) + (cur.length ? gap : 0);
        cur.push(...group);
        if (group.length === 2) i += 1;
      }
      if (cur.length) out.push({ idx: cur, grow: used > cap() });
      setSheets(out);
      document.documentElement.dataset.apxReady = '1';
      window.dispatchEvent(new Event('si:apx-ready'));
    };
    if (document.fonts?.ready) void document.fonts.ready.then(run);
    else run();
    return () => {
      cancelled = true;
    };
  }, [items]);

  const sheet = (indexes: number[], n: number, total: number, grow = false) => (
    <div key={n} className={`pgw apxw${show ? ' show' : ''}`}>
      <article className={`page apx${grow ? ' grow' : ''}`} id={n === 1 ? 'appendix' : undefined} aria-label={`Evidence appendix, sheet ${n} of ${total}`}>
        <div className="rh">
          <span>Shelf Index, {brand}</span>
          <span>Evidence appendix</span>
        </div>
        <p className="k">{n === 1 ? 'Evidence appendix' : 'Evidence appendix, continued'}</p>
        {n === 1 ? <h2>Sources behind every finding</h2> : null}
        <div className="apx-body">
          {indexes.map((i) => (
            <div key={items[i].key} className="apx-item">
              {items[i].node}
            </div>
          ))}
        </div>
        <div className="rf">
          <span>{footer}</span>
          <span>
            A{n} / A{total}
          </span>
        </div>
      </article>
    </div>
  );

  return (
    <>
      <div ref={measure} className="apx-measure" aria-hidden="true">
        <div className="pgw" data-m="first">
          <article className="page apx">
            <div className="rh">
              <span>.</span>
            </div>
            <p className="k">Evidence appendix</p>
            <h2>Sources behind every finding</h2>
            <div className="apx-body" />
            <div className="rf">
              <span>.</span>
            </div>
          </article>
        </div>
        <div className="pgw" data-m="next">
          <article className="page apx">
            <div className="rh">
              <span>.</span>
            </div>
            <p className="k">Evidence appendix, continued</p>
            <div className="apx-body" />
            <div className="rf">
              <span>.</span>
            </div>
          </article>
        </div>
        <div className="pgw" data-m="list-wrap">
          <article className="page apx grow">
            <div className="apx-body" data-m="items">
              {items.map((it) => (
                <div key={it.key} className="apx-item">
                  {it.node}
                </div>
              ))}
            </div>
          </article>
        </div>
      </div>
      {sheets ? sheets.map((s, i) => sheet(s.idx, i + 1, sheets.length, s.grow)) : sheet(items.map((_, i) => i), 1, 1, true)}
    </>
  );
}

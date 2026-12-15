'use client';

import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';

/**
 * The approved prototype's report reader: page thumbnails, previous and next, one page or all pages,
 * and Download PDF. Every page stays in the document; printing (Save as PDF) always prints all twelve
 * pages and the evidence appendix, whatever is on screen.
 */
export function ReportReader({ titles, pages, appendix, backHref, auto }: { titles: readonly string[]; pages: ReactNode[]; appendix: ReactNode; backHref: string; auto: boolean }) {
  const [pg, setPg] = useState(0);
  const [all, setAll] = useState(false);

  useEffect(() => {
    if (!auto) return;
    let done = false;
    const go = () => {
      if (done) return;
      done = true;
      window.setTimeout(() => window.print(), 300);
    };
    if (document.fonts?.ready) void document.fonts.ready.then(go);
    else go();
  }, [auto]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (all || (e.target as HTMLElement | null)?.closest('input, textarea, select')) return;
      if (e.key === 'ArrowRight') setPg((p) => Math.min(p + 1, titles.length));
      if (e.key === 'ArrowLeft') setPg((p) => Math.max(p - 1, 0));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [all, titles.length]);

  const count = titles.length + 1; // the appendix is the last stop
  const label = pg < titles.length ? `Page ${pg + 1} of 12, ${titles[pg]}` : 'Evidence appendix';

  return (
    <div className="si-rp">
      <aside className="thumbs no-print" aria-label="Pages">
        {[...titles, 'Evidence appendix'].map((t, i) => (
          <button
            key={t}
            type="button"
            className={`th${!all && i === pg ? ' on' : ''}`}
            aria-current={!all && i === pg ? 'page' : undefined}
            onClick={() => {
              setAll(false);
              setPg(i);
              window.scrollTo({ top: 0 });
            }}
          >
            <span className={`mini${i === 0 ? ' dk' : ''}`} aria-hidden="true">
              {i ? (
                <>
                  <i style={{ top: '14%', width: '40%' }} />
                  <i style={{ top: '22%' }} />
                  <i style={{ top: '28%', right: '30%' }} />
                  <i style={{ top: '40%', height: '14%', opacity: 0.6 }} />
                </>
              ) : null}
            </span>
            {i < titles.length ? `${i + 1} ${t}` : 'A Appendix'}
          </button>
        ))}
      </aside>
      <div className="reader">
        <div className="rbar no-print">
          <a href={backHref} className="rb-link">
            ← Report
          </a>
          <button type="button" aria-label="Previous page" disabled={all || pg === 0} onClick={() => setPg((p) => Math.max(p - 1, 0))}>
            ←
          </button>
          <span aria-live="polite">{all ? `All 12 pages and the appendix` : label}</span>
          <button type="button" aria-label="Next page" disabled={all || pg === count - 1} onClick={() => setPg((p) => Math.min(p + 1, count - 1))}>
            →
          </button>
          <button type="button" aria-pressed={all} onClick={() => setAll((a) => !a)}>
            {all ? 'One page' : 'All pages'}
          </button>
          <button type="button" className="pdf" onClick={() => window.print()}>
            Download PDF
          </button>
        </div>
        <p className="g small no-print">
          A4, 210 by 297 mm. Grain cover, light inner pages. Download PDF opens the browser&apos;s Save as PDF; on a phone, use Share, then Save to Files.
        </p>
        {pages.map((p, i) => (
          <div key={i} className={`pgw${all || i === pg ? ' show' : ''}`}>
            {p}
          </div>
        ))}
        <div className={`pgw apxw${all || pg === count - 1 ? ' show' : ''}`}>{appendix}</div>
      </div>
    </div>
  );
}

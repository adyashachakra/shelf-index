'use client';

import { useState } from 'react';

export interface NamedRow {
  name: string;
  audited: boolean;
  visibility: number | null;
  sentiment: number | null;
  visibilityNote?: string;
  sentimentNote?: string;
}

/**
 * The approved prototype's "Named by Gemini" bars: one score at a time, never combined. A brand without the
 * chosen score is hatched with the reason, not drawn as zero or ranked.
 */
export function NamedByAi({ rows }: { rows: NamedRow[] }) {
  const [mode, setMode] = useState<'vis' | 'sent'>('vis');
  const sorted = [...rows].sort((a, b) => {
    const av = mode === 'vis' ? a.visibility : a.sentiment;
    const bv = mode === 'vis' ? b.visibility : b.sentiment;
    if (a.audited) return -1;
    if (b.audited) return 1;
    return (bv ?? -1) - (av ?? -1);
  });
  return (
    <div className="si-nba">
      <div className="si-bh">
        <h3>{mode === 'vis' ? 'Named by Gemini' : 'Liked by people'}</h3>
        <span className="si-segtab" role="tablist" aria-label="Score shown">
          <button type="button" role="tab" aria-selected={mode === 'vis'} className={mode === 'vis' ? 'on' : ''} onClick={() => setMode('vis')}>
            Gemini visibility
          </button>
          <button type="button" role="tab" aria-selected={mode === 'sent'} className={mode === 'sent' ? 'on' : ''} onClick={() => setMode('sent')}>
            Sentiment
          </button>
        </span>
      </div>
      <div className="cmp">
        {sorted.map((r) => {
          const v = mode === 'vis' ? r.visibility : r.sentiment;
          const note = mode === 'vis' ? r.visibilityNote : r.sentimentNote;
          if (v === null) {
            return (
              <div key={r.name} className={`cr na${r.audited ? ' me' : ''}`}>
                <span>{r.name}</span>
                <span className="t">{note ?? 'Not scored'}</span>
                <span className="v">n/a</span>
              </div>
            );
          }
          return (
            <div key={r.name} className={`cr${r.audited ? ' me' : ''}`}>
              <span>{r.name}</span>
              <span className="t">
                <span className="f" style={{ width: `${v}%` }} />
              </span>
              <span className="v">{v}</span>
            </div>
          );
        })}
      </div>
      <p className="si-key">One score at a time, never combined. The audited brand is in orange.</p>
    </div>
  );
}

'use client';

import { wholeOrNothing, wholeTitle } from '@/lib/report/pages';
import { useState } from 'react';
import type { ChecklistItem } from '@/lib/types';

export interface DiscoverabilityItem {
  id: string;
  text: string;
  source: ChecklistItem['source'];
  state: 'answered' | 'partial' | 'missing' | 'uncertain';
  url?: string;
  quote?: string;
  note?: string;
  geminiNamedBrand?: boolean | null;
  fix?: string;
}

const STATE_WORD: Record<DiscoverabilityItem['state'], string> = {
  answered: 'Answered',
  partial: 'Touched on',
  missing: 'Not found',
  uncertain: 'Could not judge',
};

/**
 * Product discoverability, as approved: one tile per buyer question, clickable. The panel shows why
 * shoppers ask it, what the brand's own site says (with the page), whether Gemini named the brand for it,
 * and the related fix. Everything shown comes from the saved report.
 */
export function Discoverability({
  items,
  pagesRead,
  domain,
  brand,
  illustrative,
}: {
  items: DiscoverabilityItem[];
  pagesRead: number;
  domain: string | null;
  brand: string;
  illustrative?: boolean;
}) {
  const firstMissing = Math.max(
    0,
    items.findIndex((i) => i.state === 'missing'),
  );
  const [sel, setSel] = useState(firstMissing);
  if (items.length === 0) {
    return <p className="si-empty">No buyer questions could be checked against the brand&apos;s site in this audit.</p>;
  }
  const item = items[Math.min(sel, items.length - 1)];
  return (
    <div className="si-pqx">
      <div className="si-pqg" role="listbox" aria-label="Buyer questions">
        {items.map((q, i) => (
          <button
            key={q.id}
            type="button"
            role="option"
            aria-selected={i === sel}
            className={`si-pq is-${q.state}${i === sel ? ' on' : ''}`}
            onClick={() => setSel(i)}
          >
            <b>{q.text}</b>
            <span>{STATE_WORD[q.state]}</span>
          </button>
        ))}
      </div>
      <div className="si-pqd" aria-live="polite">
        <p className="si-cap-h">{item.source === 'customer_concern' ? 'A concern customers raise' : 'A question shoppers ask in this category'}</p>
        <h4>{item.text}</h4>
        <dl>
          <div>
            <dt>On {domain ?? 'the brand’s site'}</dt>
            <dd>
              <span className={`si-pill is-${item.state}`}>{STATE_WORD[item.state]}</span>{' '}
              {item.quote ? (
                <>
                  <span className="mark">&ldquo;{wholeOrNothing(item.quote)}&rdquo;</span>{' '}
                  {item.url ? (
                    illustrative ? (
                      <span className="text-ink-faint">(example page)</span>
                    ) : (
                      <a href={item.url} target="_blank" rel="noopener noreferrer">
                        source page
                      </a>
                    )
                  ) : null}
                </>
              ) : item.state === 'missing' ? (
                `Not found in the ${pagesRead} pages read.`
              ) : null}
              {item.note ? <span className="block text-ink-faint">{item.note}</span> : null}
            </dd>
          </div>
          <div>
            <dt>When Gemini answered it</dt>
            <dd>
              {item.geminiNamedBrand === true
                ? `${brand} was named.`
                : item.geminiNamedBrand === false
                  ? `${brand} was not named.`
                  : item.source === 'customer_concern'
                    ? 'Not asked of Gemini: this came from what customers say.'
                    : 'Not recorded for this question.'}
            </dd>
          </div>
          {item.fix ? (
            <div>
              <dt>Related fix</dt>
              <dd>{item.fix}</dd>
            </div>
          ) : null}
        </dl>
      </div>
    </div>
  );
}

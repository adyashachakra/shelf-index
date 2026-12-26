'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { formatLocal } from '@/lib/report/dates';
import { checkAudit, clearHistory, expectedExpiry, forgetAudit, pastRetention, readHistory, type HistoryEntry, type HistoryState } from '@/lib/history';

// The list is read from this browser's storage after mount, so dates are always in the visitor's own zone.
function fmt(d: Date): string {
  return formatLocal(d.toISOString());
}

const STATE_TEXT: Record<HistoryState | 'checking', string> = {
  checking: 'Checking',
  available: 'Available',
  running: 'In progress',
  stopped: 'Stopped, no report',
  expired: 'Expired',
  unknown: 'Could not check',
};

export function HistoryList() {
  const [entries, setEntries] = useState<HistoryEntry[] | null>(null);
  const [states, setStates] = useState<Record<string, HistoryState | 'checking'>>({});

  useEffect(() => {
    const list = readHistory();
    setEntries(list);
    const initial: Record<string, HistoryState | 'checking'> = {};
    for (const e of list) initial[e.id] = pastRetention(e) ? 'expired' : 'checking';
    setStates(initial);
    // Only entries that may still exist are checked, one request each, through the existing status route.
    for (const e of list) {
      if (initial[e.id] !== 'checking') continue;
      void checkAudit(e.id).then((s) => setStates((prev) => ({ ...prev, [e.id]: s })));
    }
  }, []);

  if (entries === null) return <p className="g">Loading…</p>;

  if (entries.length === 0) {
    return (
      <div className="si-hist-empty">
        <h2 className="si-h2">No saved audits yet</h2>
        <p className="g">When you start an audit, or open a report link, it appears here on this device.</p>
        <p className="si-hcta">
          <Link href="/#start" className="btn">
            Start an audit <span aria-hidden="true">→</span>
          </Link>
          <Link href="/example" className="tlk">
            Example report
          </Link>
        </p>
      </div>
    );
  }

  return (
    <>
      <ul className="si-hist-list">
        {entries.map((e) => {
          const state = states[e.id] ?? 'checking';
          const expiry = expectedExpiry(e);
          const date = new Date(e.reportCreatedAt ?? e.addedAt);
          return (
            <li key={e.id} className={`si-hist-row is-${state}`}>
              <div className="si-hist-main">
                <p className="si-hist-brand">{e.brand}</p>
                <p className="g">
                  {e.category} · {e.reportCreatedAt ? 'Report from' : 'Started'} {fmt(date)}
                </p>
              </div>
              <p className="si-hist-state">
                <span className={`si-pill is-${state}`}>{STATE_TEXT[state]}</span>
                <span className="g small">
                  {state === 'expired'
                    ? 'Reports are kept for 7 days. This one has been deleted and cannot be recovered.'
                    : state === 'stopped'
                      ? 'This audit stopped before a report was made.'
                      : state === 'unknown'
                        ? 'The report store could not be reached. Try again later.'
                        : expiry
                          ? `Kept until about ${fmt(expiry)}`
                          : ''}
                </span>
              </p>
              <div className="si-hist-act">
                {state === 'available' ? (
                  <>
                    <Link href={`/report/${e.id}`} className="tlk">
                      Open report
                    </Link>
                    <a href={`/report/${e.id}/pdf?print=1`} className="tlk" target="_blank" rel="noopener">
                      Download PDF
                    </a>
                  </>
                ) : state === 'running' ? (
                  <Link href={`/audit/${e.id}`} className="tlk">
                    Open progress
                  </Link>
                ) : null}
                <button
                  type="button"
                  className="si-hist-x"
                  onClick={() => {
                    forgetAudit(e.id);
                    setEntries((prev) => (prev ?? []).filter((x) => x.id !== e.id));
                  }}
                  aria-label={`Remove ${e.brand} from this list`}
                >
                  Remove
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        className="tlk si-hist-clear"
        onClick={() => {
          clearHistory();
          setEntries([]);
        }}
      >
        Clear this list
      </button>
    </>
  );
}

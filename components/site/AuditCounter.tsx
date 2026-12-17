'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

/*
 * MOCKUP ONLY (branch audit-counter-mockup). Shows the daily audit counter in three states, chosen with
 * ?counter=available|used|none. The numbers are examples (the code default DAILY_SCAN_LIMIT of 2 audits a day for
 * the site, 1 per visitor); the real build will read the existing limit counters. The reset time is real: the daily
 * counters are keyed by the day in QUOTA_TIMEZONE (default America/Los_Angeles), so they reset at midnight Pacific.
 */

type Mode = 'available' | 'used' | 'none';
const SITE_LIMIT = 2;
const RESET_ZONE = 'America/Los_Angeles';

/** The next midnight in the reset zone, as a moment in time. */
function nextReset(now: Date): Date {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: RESET_ZONE, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })
      .formatToParts(now)
      .map((x) => [x.type, Number(x.value)]),
  );
  const zoneAsUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  const offset = zoneAsUtc - Math.floor(now.getTime() / 1000) * 1000;
  return new Date(Date.UTC(p.year, p.month - 1, p.day + 1) - offset);
}

function resetWords(now: Date): { local: string; wait: string } {
  const at = nextReset(now);
  const mins = Math.max(1, Math.round((at.getTime() - now.getTime()) / 60_000));
  const h = Math.floor(mins / 60);
  return {
    local: at.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }),
    wait: h > 0 ? `${h} h ${mins % 60} min` : `${mins} min`,
  };
}

export function AuditCounter() {
  const [mode, setMode] = useState<Mode>('available');
  const [reset, setReset] = useState<{ local: string; wait: string } | null>(null);

  useEffect(() => {
    const m = new URLSearchParams(window.location.search).get('counter');
    if (m === 'used' || m === 'none') setMode(m);
    setReset(resetWords(new Date()));
  }, []);

  const left = mode === 'none' ? 0 : 1;
  const when = reset ? `after midnight Pacific time (${reset.local} your time, in ${reset.wait})` : 'after midnight Pacific time';

  return (
    <div className={`si-counter is-${mode}`} aria-live="polite">
      <div className="si-counter-top">
        <span className={`si-pill ${mode === 'available' ? 'is-available' : mode === 'used' ? 'is-running' : 'is-stopped'}`}>
          {mode === 'available' ? 'Open today' : mode === 'used' ? 'Used today' : 'None left today'}
        </span>
        <span className="si-counter-meter" role="img" aria-label={`${left} of ${SITE_LIMIT} audits left today`}>
          {Array.from({ length: SITE_LIMIT }, (_, i) => (
            <i key={i} className={i < left ? 'on' : ''} />
          ))}
        </span>
      </div>

      {mode === 'available' ? (
        <>
          <p className="si-counter-h">
            {left} of {SITE_LIMIT} audits left today
          </p>
          <p className="si-counter-t">
            You have not used your free audit yet. The count resets {when}.
          </p>
        </>
      ) : mode === 'used' ? (
        <>
          <p className="si-counter-h">You have used your audit for today</p>
          <p className="si-counter-t">
            Each visitor gets one free audit a day. You can start another {when}. A brand audited in the last 7 days still
            opens instantly, and your reports are kept for 7 days in <Link href="/history">My audits</Link>.
          </p>
        </>
      ) : (
        <>
          <p className="si-counter-h">Today&apos;s free audits are all used</p>
          <p className="si-counter-t">
            Sorry about the wait. Shelf Index runs on free quotas, so only {SITE_LIMIT} audits can run each day across the
            whole site. You can try again {when}. A brand audited in the last 7 days still opens instantly.
          </p>
          <p className="si-counter-links">
            <Link href="/example" className="btn btn-sm">
              Read the sample report <span aria-hidden="true">→</span>
            </Link>
            <Link href="/history" className="tlk">
              Open My audits
            </Link>
          </p>
        </>
      )}
    </div>
  );
}

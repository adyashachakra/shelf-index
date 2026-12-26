'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

/**
 * The daily audit counter above the audit form, so a visitor knows before typing whether an audit can start today.
 * It reads GET /api/limits (the existing limit counters, read-only). If the counters cannot be read, it shows nothing:
 * missing data is never shown as 0, and the start route still checks the real limits.
 */

export interface LimitsResponse {
  available: boolean;
  siteLimit?: number;
  siteLeft?: number;
  visitorLimit?: number;
  visitorUsed?: number;
  blocked?: 'monthly' | 'gemini' | 'daily' | 'visitor' | null;
  resetAt?: string;
  resetPhrase?: string;
  message?: string | null;
}

/** "3:00 AM" in the visitor's own time, and the wait, e.g. "4 h 39 min". */
export function resetWords(resetAt: string, now: Date = new Date()): { local: string; wait: string } | null {
  const at = new Date(resetAt);
  if (Number.isNaN(at.getTime())) return null;
  const mins = Math.max(1, Math.round((at.getTime() - now.getTime()) / 60_000));
  const h = Math.floor(mins / 60);
  return {
    local: at.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }),
    wait: h > 0 ? `${h} h ${mins % 60} min` : `${mins} min`,
  };
}

export function AuditCounter() {
  const [limits, setLimits] = useState<LimitsResponse | null>(null);
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/limits', { cache: 'no-store' })
      .then((r) => (r.ok ? (r.json() as Promise<LimitsResponse>) : null))
      .then((body) => {
        if (!cancelled) {
          setLimits(body);
          setNow(new Date());
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  if (!limits || !now) return null;
  return <AuditCounterView limits={limits} now={now} />;
}

/** The counter itself, from a /api/limits answer. Renders nothing when the limits are not known. */
export function AuditCounterView({ limits, now }: { limits: LimitsResponse; now: Date }) {
  const { siteLimit, siteLeft, visitorUsed, blocked, resetAt, resetPhrase } = limits;
  if (!limits.available || siteLimit === undefined || siteLeft === undefined || !resetAt || !resetPhrase) return null;

  const mode = blocked === 'visitor' ? 'used' : blocked ? 'none' : 'available';
  const words = resetWords(resetAt, now);
  const when = words ? `${resetPhrase} (${words.local} your time, in ${words.wait})` : resetPhrase;
  const left = mode === 'none' ? 0 : siteLeft;

  return (
    <div className={`si-counter is-${mode}`} data-testid="audit-counter">
      <div className="si-counter-top">
        <span className={`si-pill ${mode === 'available' ? 'is-available' : mode === 'used' ? 'is-running' : 'is-stopped'}`}>
          {mode === 'available' ? 'Open today' : mode === 'used' ? 'Used today' : 'None left today'}
        </span>
        {siteLimit > 0 && siteLimit <= 10 ? (
          <span className="si-counter-meter" role="img" aria-label={`${left} of ${siteLimit} audits left today`}>
            {Array.from({ length: siteLimit }, (_, i) => (
              <i key={i} className={i < left ? 'on' : ''} />
            ))}
          </span>
        ) : null}
      </div>

      {mode === 'available' ? (
        <>
          <p className="si-counter-h">
            {siteLeft} of {siteLimit} audits left today
          </p>
          <p className="si-counter-t">
            {visitorUsed === 0 ? 'You have not used your free audit yet. ' : ''}The count resets {when}.
          </p>
        </>
      ) : mode === 'used' ? (
        <>
          <p className="si-counter-h">You have used your audit for today</p>
          <p className="si-counter-t">
            Each visitor gets one free audit a day. You can start another {when}. A brand audited in the last 7 days still
            opens instantly, and your reports are kept for 7 days in <Link href="/history">My audits</Link>. In the
            meantime, you can read the <Link href="/example">sample report</Link>.
          </p>
        </>
      ) : (
        <>
          {blocked === 'daily' ? (
            <>
              <p className="si-counter-h">Today&apos;s free audits are all used</p>
              <p className="si-counter-t">
                Sorry about the wait. Shelf Index runs on free quotas, so only {siteLimit} audits can run each day across
                the whole site. You can try again {when}. A brand audited in the last 7 days still opens instantly.
              </p>
            </>
          ) : (
            <p className="si-counter-t">{limits.message}</p>
          )}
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

'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { BRAND_MAX_LENGTH, CATEGORIES, COVERAGE_TEXT, CUSTOM_CATEGORY_MAX_LENGTH, getCategory } from '@/lib/categories';
import { rememberAudit } from '@/lib/history';
import { reviewAuditDetails } from '@/lib/form-review';
import type { StartErrorCode, StartResponse } from '@/lib/types';
import { resetWords } from '@/components/site/AuditCounter';

/** A report saved for the same brand and category in the last 7 days, offered before a fresh audit runs. */
export interface RecentReport {
  id: string;
  createdAt: string | null;
}

/** "25 Dec 2026" in the visitor's own time zone, or null for a missing or bad date. */
export function reportDay(iso: string | null, timeZone?: string): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone }).format(d);
}

export function recentLabel(recent: RecentReport, timeZone?: string): string {
  const day = reportDay(recent.createdAt, timeZone);
  return day ? `See the report from ${day}` : 'See the saved report';
}

/**
 * The choice shown when the same brand and category were audited in the last 7 days (PD-29). Opening the saved report
 * uses nothing; a fresh audit counts toward the daily limits as normal. The saved report is never opened for the visitor.
 */
export function RecentChoice({ recent, brand, category, busy, onFresh, onOpen, onChange, timeZone }: {
  recent: RecentReport;
  brand: string;
  category: string;
  busy: boolean;
  onFresh: () => void;
  onOpen: () => void;
  onChange: () => void;
  timeZone?: string;
}) {
  const day = reportDay(recent.createdAt, timeZone);
  return (
    <div className="si-recent" data-testid="recent-choice">
      <p className="mt-2 text-[1.2rem] leading-snug">
        <span className="mark">{brand}</span> in <span className="mark">{category}</span> was audited {day ? `on ${day}` : 'in the last 7 days'}.
      </p>
      <p className="ui mt-2 text-[0.9rem] text-ink-soft">
        That report opens instantly and uses nothing. A fresh audit asks again today and counts as one of your free daily
        audits.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
        <Link href={`/report/${recent.id}`} className="btn" onClick={onOpen}>
          {recentLabel(recent, timeZone)} <span aria-hidden="true">→</span>
        </Link>
        <button type="button" className="btn btn-ghost" disabled={busy} onClick={onFresh}>
          {busy ? 'Starting the audit' : 'Run a fresh audit'}
        </button>
        <button type="button" className="tlk" disabled={busy} onClick={onChange}>
          Change brand or category
        </button>
      </div>
    </div>
  );
}

const LIMIT_CODES: readonly StartErrorCode[] = ['daily_limit', 'visitor_limit', 'monthly_limit', 'gemini_quota'];

/**
 * What a visitor sees when the day's (or month's) audits are used up (PD-29): said kindly, when they open again in the
 * visitor's own time, and where to read something now: the sample report and any recent report for this brand.
 */
export function LimitNotice({ code, message, resetAt, recent, now, timeZone }: {
  code: StartErrorCode;
  message: string;
  resetAt?: string;
  recent: RecentReport | null;
  now: Date;
  timeZone?: string;
}) {
  const heading =
    code === 'daily_limit'
      ? "Sorry, today's free audits are all used."
      : code === 'visitor_limit'
        ? 'You have used your free audit for today.'
        : message;
  const words = resetAt ? resetWords(resetAt, now) : null;
  const day = resetAt && code === 'monthly_limit' ? reportDay(resetAt, timeZone) : null;
  const when = words
    ? code === 'monthly_limit'
      ? `New audits open again on ${day ?? 'the 1st'}, at ${words.local} your time.`
      : `New audits open again at ${words.local} your time, in ${words.wait}.`
    : null;
  return (
    <div className="si-notice mt-6" data-testid="limit-notice">
      <p className="font-semibold">{heading}</p>
      {when ? <p className="mt-1">{when}</p> : null}
      <p className="mt-1 text-ink-soft">
        Shelf Index runs on free quotas so it stays free for everyone, which means only a few audits can run each day. In the
        meantime you can read{recent ? ' the recent report for this brand or' : ''} the sample report.
      </p>
      <p className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
        {recent ? (
          <Link href={`/report/${recent.id}`} className="btn btn-sm">
            {recentLabel(recent, timeZone)} <span aria-hidden="true">→</span>
          </Link>
        ) : null}
        <Link href="/example" className={recent ? 'tlk' : 'btn btn-sm'}>
          Read the sample report
        </Link>
      </p>
    </div>
  );
}

export function AuditForm() {
  const router = useRouter();
  const [brand, setBrand] = useState('');
  // No category is preselected: the visitor chooses one, so an audit is never run in a category by default.
  const [category, setCategory] = useState('');
  const [customCategory, setCustomCategory] = useState('');
  // The audit starts only from the review step below, by a button that is not the form's submit button.
  const [reviewing, setReviewing] = useState(false);
  const changeButton = useRef<HTMLButtonElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [limit, setLimit] = useState<{ code: StartErrorCode; resetAt?: string } | null>(null);
  const [recent, setRecent] = useState<RecentReport | null>(null);

  // Opening the review step moves focus to "Change details", so pressing Return there goes back rather than starting.
  useEffect(() => {
    if (reviewing) changeButton.current?.focus();
  }, [reviewing]);

  const details = reviewAuditDetails({ brand, category, customCategory });
  const categoryName = details.ok ? details.categoryName : '';

  function review() {
    if (busy) return;
    if (!details.ok) {
      setMessage(details.message);
      return;
    }
    setMessage(null);
    setReviewing(true);
  }

  function backToDetails() {
    setReviewing(false);
    setMessage(null);
    setLimit(null);
    setRecent(null);
  }

  /** fresh: the visitor chose "Run a fresh audit" over the report saved in the last 7 days. */
  async function submit(fresh = false) {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    setLimit(null);
    try {
      const response = await fetch('/api/audits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ brand, category, customCategory, ...(fresh ? { fresh: true } : {}) }),
      });
      const result = (await response.json()) as StartResponse;
      if (result.status === 'error') {
        setMessage(result.message);
        setLimit(LIMIT_CODES.includes(result.code) ? { code: result.code, resetAt: result.resetAt } : null);
        setBusy(false);
        return;
      }
      if (result.status === 'cached') {
        // Never opened for the visitor: they choose between the saved report and a fresh audit.
        setRecent({ id: result.id, createdAt: result.createdAt ?? null });
        setBusy(false);
        return;
      }
      // Kept on this device only, so the visitor can find the report again under "My audits".
      rememberAudit({ id: result.id, brand: brand.trim(), category: categoryName });
      router.push(`/audit/${result.id}`);
    } catch {
      setMessage('The audit could not be started. Check your connection and try again.');
      setBusy(false);
    }
  }

  const inputClass =
    'si-field mt-2 block w-full';

  return (
    <form
      className="si-form"
      onSubmit={(event) => {
        // Return, or the button below, only opens the review step. It never starts an audit.
        event.preventDefault();
        review();
      }}
    >
      <div className="grid gap-8 sm:grid-cols-2">
        <label className="si-label">
          Brand name
          <input
            className={inputClass}
            name="brand"
            type="text"
            value={brand}
            disabled={reviewing}
            onChange={(event) => setBrand(event.target.value)}
            maxLength={BRAND_MAX_LENGTH}
            placeholder="A brand you want audited"
            autoComplete="off"
            required
          />
        </label>
        <label className="si-label">
          Category
          <select className={inputClass} name="category" value={category} disabled={reviewing} required onChange={(event) => {
              setCategory(event.target.value);
              // Lets the question explorer on the same page show this category's questions.
              window.dispatchEvent(new CustomEvent('si:category', { detail: event.target.value }));
            }}>
            <option value="" disabled>
              Choose a category
            </option>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {getCategory(category) ? (
        <p className="si-coverage" aria-live="polite">
          <b>{COVERAGE_TEXT[getCategory(category)!.coverage].label}.</b> {COVERAGE_TEXT[getCategory(category)!.coverage].detail}
        </p>
      ) : null}

      {category === 'other' ? (
        <label className="si-label mt-6">
          Describe the category
          <input
            className={inputClass}
            name="customCategory"
            type="text"
            value={customCategory}
            disabled={reviewing}
            onChange={(event) => setCustomCategory(event.target.value)}
            maxLength={CUSTOM_CATEGORY_MAX_LENGTH}
            placeholder="For example: running shoes"
            autoComplete="off"
            required
          />
        </label>
      ) : null}

      {reviewing ? (
        <div className="si-review mt-8" role="group" aria-label="Check the audit details">
          <p className="ui text-[0.95rem] text-ink-soft">Check before starting</p>
          <p className="mt-2 text-[1.2rem] leading-snug">
            Audit <span className="mark">{brand.trim()}</span> as a brand in the category{' '}
            <span className="mark">{categoryName}</span>?
          </p>
          {/* Once the saved-report choice shows, "Start audit" is gone and the choice says what each option uses. */}
          {recent ? null : <p className="ui mt-2 text-[0.9rem] text-ink-soft">
            Nothing has been used yet. Changing the brand or the category here does not use one of the free daily audits or any
            search quota. The audit begins only when you press &ldquo;Start audit&rdquo;.
          </p>}
          {recent ? (
            <RecentChoice
              recent={recent}
              brand={brand.trim()}
              category={categoryName}
              busy={busy}
              onFresh={() => void submit(true)}
              onOpen={() => rememberAudit({ id: recent.id, brand: brand.trim(), category: categoryName })}
              onChange={backToDetails}
            />
          ) : (
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
              <button type="button" ref={changeButton} disabled={busy} onClick={backToDetails} className="btn btn-ghost">
                Change brand or category
              </button>
              <button type="button" disabled={busy} onClick={() => void submit()} className="btn">
                {busy ? 'Starting the audit' : 'Start audit'}
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
          <button type="submit" className="btn">
            Review audit <span aria-hidden="true">→</span>
          </button>
          <p className="ui text-[0.9rem] text-ink-soft">
            You will check the brand and category before anything starts. A new audit then usually takes one to three minutes. If the brand was
            audited in the last 7 days, you can open that report instantly or run a fresh audit.
          </p>
        </div>
      )}

      <div aria-live="polite">
        {message && limit ? (
          <LimitNotice code={limit.code} message={message} resetAt={limit.resetAt} recent={recent} now={new Date()} />
        ) : message ? (
          <div className="si-notice mt-6">
            <p className="font-semibold">{message}</p>
          </div>
        ) : null}
      </div>
    </form>
  );
}

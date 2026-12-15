'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { BRAND_MAX_LENGTH, CATEGORIES, COVERAGE_TEXT, CUSTOM_CATEGORY_MAX_LENGTH, getCategory } from '@/lib/categories';
import { rememberAudit } from '@/lib/history';
import { reviewAuditDetails } from '@/lib/form-review';
import type { StartResponse } from '@/lib/types';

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
  const [limitReached, setLimitReached] = useState(false);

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

  async function submit() {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    setLimitReached(false);
    try {
      const response = await fetch('/api/audits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ brand, category, customCategory }),
      });
      const result = (await response.json()) as StartResponse;
      if (result.status === 'error') {
        setMessage(result.message);
        setLimitReached(['daily_limit', 'visitor_limit', 'monthly_limit', 'gemini_quota'].includes(result.code));
        setBusy(false);
        return;
      }
      // Kept on this device only, so the visitor can find the report again under "My audits".
      rememberAudit({ id: result.id, brand: brand.trim(), category: categoryName });
      // A cached audit opens as a finished report; a new or running one opens its progress page.
      router.push(result.status === 'cached' ? `/report/${result.id}` : `/audit/${result.id}`);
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
          <p className="ui mt-2 text-[0.9rem] text-ink-soft">
            Nothing has been used yet. Changing the brand or the category here does not use one of the free daily audits or any
            search quota. The audit begins only when you press &ldquo;Start audit&rdquo;.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
            <button
              type="button"
              ref={changeButton}
              disabled={busy}
              onClick={() => {
                setReviewing(false);
                setMessage(null);
              }}
              className="btn btn-ghost"
            >
              Change brand or category
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void submit()}
              className="btn"
            >
              {busy ? 'Starting the audit' : 'Start audit'}
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
          <button type="submit" className="btn">
            Review audit <span aria-hidden="true">→</span>
          </button>
          <p className="ui text-[0.9rem] text-ink-soft">
            You will check the brand and category before anything starts. A new audit then usually takes one to three minutes. A brand audited in the
            last 7 days opens instantly.
          </p>
        </div>
      )}

      <div aria-live="polite">
        {message ? (
          <div className="si-notice mt-6">
            <p className="font-semibold">{message}</p>
            {limitReached ? (
              <p className="mt-1 text-ink-soft">
                Free quotas keep this tool at $0 to run, so new audits are limited. You can still read the{' '}
                <Link href="/example">example report</Link>.
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </form>
  );
}

// V2.1 Preview corrections: categories, report visuals and "My audits" retention rules.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CATEGORIES } from '../lib/categories';
import { reviewAuditDetails } from '../lib/form-review';
import { expectedExpiry, pastRetention, type HistoryEntry } from '../lib/history';
import { EXAMPLE_REPORT } from '../lib/report/example-report';
import { discoverability, entryPoints, opinionSplit, perceptualMap, shareOfVoice } from '../lib/report/visuals';
import { validateAuditInput } from '../lib/validation/input';
import { QUESTION_BANK } from '../lib/audit/questions';

test('the selector lists the twelve approved categories in order', () => {
  assert.deepEqual(
    CATEGORIES.map((c) => c.label),
    ['Skincare & Beauty', 'Fashion & Apparel', 'Home & Living', 'Cookware & Kitchen', 'Food & Beverage', 'Restaurants & Hospitality', 'Automotive', 'Consumer Electronics', 'Health & Wellness', 'Travel & Leisure', 'Marketing & Agencies', 'Other'],
  );
});

test('a category with a fixed question set keeps its engine id, so its curated questions and cache keys are unchanged', () => {
  const parsed = validateAuditInput({ brand: 'COS', category: 'fashion' });
  assert.ok(parsed.ok);
  assert.equal(parsed.value.categoryId, 'fashion');
  assert.equal(parsed.value.cacheKey, 'fashion:cos');
});

test('a listed category without a curated set runs through the written-questions path under its own label', () => {
  const parsed = validateAuditInput({ brand: 'Volvo', category: 'automotive' });
  assert.ok(parsed.ok);
  assert.equal(parsed.value.categoryId, 'other');
  assert.equal(parsed.value.categoryLabel, 'Automotive');
  assert.match(parsed.value.cacheKey, /^other:automotive:/);
});

test('fixed categories show the questions the audit actually asks; written ones never claim a fixed set', () => {
  for (const c of CATEGORIES) {
    if (c.coverage === 'fixed') {
      const bank = QUESTION_BANK[c.engine as keyof typeof QUESTION_BANK].map((q) => q.text);
      for (const ex of c.examples) assert.ok(bank.includes(ex), `${c.label}: "${ex}" is not in the question bank`);
    } else {
      assert.equal(c.engine, 'other', `${c.label} has no curated bank`);
    }
  }
});

test('no category shows another category\'s questions', () => {
  const auto = CATEGORIES.find((c) => c.id === 'automotive')!;
  assert.ok(auto.examples.every((q) => !/skin/i.test(q)));
});

test('"Other" still asks for a description', () => {
  assert.deepEqual(reviewAuditDetails({ brand: 'X', category: 'other', customCategory: '' }), { ok: false, message: 'Describe the category.' });
});

test('opinion circles read the counted split; the middle group is the counted mixed opinions, shown as "Neutral"', () => {
  const s = opinionSplit(EXAMPLE_REPORT);
  const raw = EXAMPLE_REPORT.perception.detail.raw;
  assert.equal(s.positive + s.neutral + s.negative, raw.counted);
  assert.equal(s.neutral, raw.mixed);
  assert.equal(s.noOpinion, raw.neutral);
});

test('the perceptual map places only brands with both scores and lists the rest with a reason', () => {
  const { points, unplaced } = perceptualMap(EXAMPLE_REPORT);
  for (const p of points) {
    const row = EXAMPLE_REPORT.competitors.rows.find((r) => r.name === p.name)!;
    assert.equal(row.visibility.status, 'scored');
    assert.equal(row.sentiment.status, 'scored');
  }
  assert.ok(unplaced.every((u) => u.reason.length > 0));
  assert.equal(points.length + unplaced.length, EXAMPLE_REPORT.competitors.rows.length);
});

test('share of voice counts recommendations in counted answers only, and always shows the audited brand', () => {
  const { rows, total, counted } = shareOfVoice(EXAMPLE_REPORT);
  assert.equal(counted, EXAMPLE_REPORT.visibility.detail.counted);
  assert.equal(rows.reduce((s, r) => s + r.mentions, 0), total);
  assert.ok(rows.some((r) => r.audited));
});

test('product discoverability has one row per checklist item and entry points one per counted question', () => {
  assert.equal(discoverability(EXAMPLE_REPORT).rows.length, EXAMPLE_REPORT.contentGap.detail.checklist.length);
  assert.equal(entryPoints(EXAMPLE_REPORT).length, EXAMPLE_REPORT.visibility.detail.counted);
});

test('My audits: a report expires 7 days after it was generated, and an unfinished audit after 8', () => {
  const day = 86_400_000;
  const now = Date.parse('2026-12-15T12:00:00Z');
  const base = (offset: number): HistoryEntry => ({ id: 'abcdefabcdefabcd1234', brand: 'B', category: 'C', addedAt: new Date(now - offset).toISOString() });
  const fresh = { ...base(2 * day), reportCreatedAt: new Date(now - 2 * day).toISOString() };
  const old = { ...base(8 * day), reportCreatedAt: new Date(now - 8 * day).toISOString() };
  assert.equal(pastRetention(fresh, now), false);
  assert.equal(pastRetention(old, now), true);
  assert.equal(expectedExpiry(fresh)?.toISOString(), new Date(now + 5 * day).toISOString());
  assert.equal(pastRetention(base(7 * day), now), false);
  assert.equal(pastRetention(base(9 * day), now), true);
});

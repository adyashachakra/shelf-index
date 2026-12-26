// TEST DATA, NOT REAL AUDIT OUTPUT (quality pass, 25 Dec 2026).
//
// Simulated reports for the kinds of brand the report must read well for: luxury, mass, fashion, food, tech, and a
// small brand with little evidence. Each one is the illustrative example report (lib/report/example-report.ts),
// renamed and with its scores, placements, category and site questions changed to fit that kind of brand. No Gemini
// call, search or live audit produced any of it. They exist so the report integrity checks run on every kind of
// brand, not only on skincare brands with middling scores.
import { siteQuestionsFor } from '@/lib/audit/brand-plan';
import { CATEGORIES } from '@/lib/categories';
import { EXAMPLE_REPORT } from '@/lib/report/example-report';
import { fewFixesNote } from '@/lib/report/diagnosis';
import type { Report } from '@/lib/types';

function renamed(name: string, domain: string): Report {
  const json = JSON.stringify(EXAMPLE_REPORT).replaceAll('Northmere Skin', name).replaceAll('northmere-skin', domain).replaceAll('Northmere', name);
  return JSON.parse(json) as Report;
}

/** Gemini names the brand in the first `named` counted answers (1st place), and in none of the others. */
function placements(r: Report, named: number, only?: (row: Report['visibility']['detail']['rows'][number]) => boolean): void {
  const v = r.visibility.detail;
  let left = named;
  let credit = 0;
  for (const row of v.rows) {
    if (row.state !== 'counted') continue;
    const others = row.topBrands.filter((b) => b !== r.brand);
    if (left > 0 && (!only || only(row))) {
      row.placement = { kind: 'recommended', position: 1 };
      row.credit = 1;
      row.topBrands = [r.brand, ...others].slice(0, 3);
      credit += 1;
      left--;
    } else {
      row.placement = { kind: 'absent' };
      row.credit = 0;
      row.topBrands = others;
    }
  }
  // The answers carry the same placements, so share of voice (lib/report/visuals.ts) agrees with visibility.
  const namedIds = new Set(v.rows.filter((row) => row.state === 'counted' && row.placement?.kind === 'recommended').map((row) => row.answerId));
  for (const answer of r.answers) {
    const recs = (answer.recommendations ?? []).filter((x) => x.brand !== r.brand);
    answer.recommendations = namedIds.has(answer.id) ? [{ ...(recs[0] ?? { reason: 'A good choice.' }), brand: r.brand, position: 1 } as (typeof recs)[number], ...recs] : recs;
  }
  v.appearances = named;
  v.creditSum = credit;
  v.averagePosition = named > 0 ? 1 : null;
  const score = Math.round((credit / v.counted) * 100);
  if (r.visibility.metric.status === 'scored') r.visibility.metric.score = score;
  const own = r.competitors.rows.find((x) => x.isAuditedBrand);
  if (own) {
    own.appearances = named;
    if (own.visibility.status === 'scored') own.visibility.score = score;
  }
  // The diagnosis is offered only when visibility is below 50 (Part 2).
  if (score >= 50) delete r.visibilityDiagnosis;
}

function perception(r: Report, score: number, split: { positive: number; mixed: number; negative: number }): void {
  if (r.perception.metric.status === 'scored') r.perception.metric.score = score;
  const raw = r.perception.detail.raw;
  Object.assign(raw, split, { counted: split.positive + split.mixed + split.negative });
  voices(r, raw.counted);
  const own = r.competitors.rows.find((x) => x.isAuditedBrand);
  if (own && own.sentiment.status === 'scored') {
    own.sentiment.score = score;
    own.sentimentSample = raw.counted;
  }
}

/** Voices that add up to the counted opinions, about two thirds of them customers. */
function voices(r: Report, counted: number): void {
  const customer = Math.round((counted * 2) / 3);
  const creator = Math.floor((counted - customer) / 2);
  r.perception.detail.byVoice = { customer, creator, publication: counted - customer - creator, unclear: 0 };
}

/** The site questions of the category, with the example's states kept in order (so the content gap is unchanged). */
function category(r: Report, formId: string): void {
  const c = CATEGORIES.find((x) => x.id === formId)!;
  r.category = { id: c.engine, label: c.label };
  const questions = siteQuestionsFor(c.engine, c.noun);
  let i = 0;
  for (const item of r.contentGap.detail.checklist) {
    if (item.source !== 'site_question') continue;
    const q = questions[i++ % questions.length];
    item.text = q.text;
  }
}

const rename = (_base: Report, name: string, domain: string, fn: (r: Report) => void): Report => {
  const r = renamed(name, domain);
  r.brand = name;
  fn(r);
  return r;
};

export const SIMULATED_REPORTS: [string, Report][] = [
  [
    'simulated luxury fashion: Gemini often, people divided',
    rename(EXAMPLE_REPORT, 'Maison Verell', 'maison-verell', (r) => {
      category(r, 'fashion');
      if (r.brandProfile) r.brandProfile.tier = 'luxury';
      placements(r, 6);
      perception(r, 55, { positive: 9, mixed: 7, negative: 7 });
    }),
  ],
  [
    'simulated mass brand: Gemini often, people doubtful',
    rename(EXAMPLE_REPORT, 'Brightway', 'brightway', (r) => {
      category(r, 'homeware');
      if (r.brandProfile) r.brandProfile.tier = 'mass';
      placements(r, 7);
      perception(r, 35, { positive: 5, mixed: 6, negative: 12 });
    }),
  ],
  [
    'simulated food brand: Gemini sometimes, people like it',
    rename(EXAMPLE_REPORT, 'Hollin Oats', 'hollin-oats', (r) => {
      category(r, 'food-beverage');
      placements(r, 3);
      perception(r, 78, { positive: 16, mixed: 4, negative: 3 });
    }),
  ],
  [
    'simulated tech brand: Gemini rarely, people like it',
    rename(EXAMPLE_REPORT, 'Quellit', 'quellit', (r) => {
      category(r, 'electronics');
      placements(r, 1);
      perception(r, 81, { positive: 17, mixed: 3, negative: 3 });
    }),
  ],
  [
    // The Aesop acceptance audit's shape (25 Dec 2026): named in every brand-specific question and no generic one.
    'simulated premium brand named only in brand-specific questions',
    rename(EXAMPLE_REPORT, 'Orrin House', 'orrin-house', (r) => {
      category(r, 'skincare');
      if (r.brandProfile) r.brandProfile.tier = 'luxury';
      const specific = new Set(r.answers.filter((a) => a.kind === 'brand_specific').map((a) => a.id));
      placements(r, 5, (row) => specific.has(row.answerId));
      perception(r, 100, { positive: 17, mixed: 0, negative: 0 });
    }),
  ],
  [
    'simulated small brand with little evidence',
    rename(EXAMPLE_REPORT, 'Tiller & Fern', 'tiller-and-fern', (r) => {
      category(r, 'skincare');
      placements(r, 0);
      r.perception.metric = { status: 'insufficient', reason: 'Only 4 usable opinions about the brand were found (at least 8 are needed).' };
      Object.assign(r.perception.detail.raw, { positive: 2, mixed: 1, negative: 1, counted: 4, neutral: 1 });
      voices(r, 4);
      r.perception.praise = [];
      r.perception.complaints = [];
      const own = r.competitors.rows.find((x) => x.isAuditedBrand);
      if (own) {
        own.sentiment = { status: 'insufficient', reason: 'Only 4 usable opinions about the brand were found (at least 8 are needed).' };
        own.sentimentSample = 4;
      }
      r.fixes = [];
      r.fixesNote = fewFixesNote(0);
      r.disconnect = { status: 'cannot_assess', reason: 'The two scores cannot be compared because audience perception could not be assessed.', disagreements: [] };
      if (r.visibilityDiagnosis) {
        r.visibilityDiagnosis.reasons = r.visibilityDiagnosis.reasons.filter((x) => x.id !== 'few_reviews');
        r.visibilityDiagnosis.reasons.push({
          id: 'few_reviews',
          text: 'This audit found 3 independent customer or reviewer sources and 1 customer discussion thread about Tiller & Fern. With little independent coverage, Gemini may have less to go on when it decides which brands to name.',
          evidenceIds: ['D1', 'R1', 'C1'],
        });
      }
    }),
  ],
];

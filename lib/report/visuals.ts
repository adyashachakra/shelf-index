// Data for the report's visual modules (share of voice, opinion circles, perceptual map, product
// discoverability). Every value here is read from the saved report. Nothing is estimated or filled in:
// when a report does not hold a value, the visual says so instead of drawing it.

import type { ChecklistItem, Report } from '../types';
import { evidenceClass } from '../evidence/relevance';
import { verifiedRecommendations } from '../scoring/visibility';
import { isRetailer, tooShortToIdentify } from './retailers';

export interface ShareRow {
  brand: string;
  mentions: number;
  pct: number;
  audited: boolean;
  /** The counted questions in which this brand was recommended. */
  questions: string[];
}

/** Brand recommendations across the counted Gemini answers (answers that were excluded or failed are left out). */
export function shareOfVoice(report: Report): { rows: ShareRow[]; total: number; counted: number } {
  const counted = new Set(report.visibility.detail.rows.filter((r) => r.state === 'counted').map((r) => r.answerId));
  const byBrand = new Map<string, { n: number; qs: string[] }>();
  for (const answer of report.answers) {
    if (answer.status !== 'answered' || !counted.has(answer.id)) continue;
    // Only recommendations the answer text really names, as visibility and the rival counts use (rivalCounts), so the
    // share of voice agrees with them (Our Place audit, 26 Dec 2026).
    for (const rec of verifiedRecommendations(answer)) {
      // A shop is not a brand, and a name too short to identify is no brand either (Brightland audit, 28 Dec 2026):
      // shops are shown as where Gemini says to buy (whereToBuy).
      if (rec.brand.toLowerCase() !== report.brand.toLowerCase() && (tooShortToIdentify(rec.brand) || isRetailer(rec.brand, report.answers))) continue;
      const entry = byBrand.get(rec.brand) ?? { n: 0, qs: [] };
      entry.n += 1;
      entry.qs.push(answer.question);
      byBrand.set(rec.brand, entry);
    }
  }
  const audited = report.brand.toLowerCase();
  const total = [...byBrand.values()].reduce((sum, e) => sum + e.n, 0);
  const rows = [...byBrand.entries()]
    .map(([brand, e]) => ({ brand, mentions: e.n, pct: total ? Math.round((e.n / total) * 100) : 0, audited: brand.toLowerCase() === audited, questions: e.qs }))
    .sort((a, b) => b.mentions - a.mentions);
  if (!rows.some((r) => r.audited)) rows.push({ brand: report.brand, mentions: 0, pct: 0, audited: true, questions: [] });
  return { rows, total, counted: counted.size };
}

/**
 * The engine's own sentiment classes (lib/scoring/perception.ts), unchanged:
 * positive, mixed (both), negative, and neutral (neither positive nor negative).
 * Positive, mixed and negative are counted in the perception score; neutral items are read but not counted.
 */
export interface OpinionSplit {
  positive: number;
  mixed: number;
  negative: number;
  /** Counted in the score: positive + mixed + negative. */
  counted: number;
  /** Neither positive nor negative. Read, not counted in the score. */
  neutral: number;
  sources: number;
  positiveEvidence: string[];
  negativeEvidence: string[];
}

export function opinionSplit(report: Report): OpinionSplit {
  const raw = report.perception.detail.raw;
  const ids = (themes: { evidenceIds: string[] }[]) => [...new Set(themes.flatMap((t) => t.evidenceIds))];
  return {
    positive: raw.positive,
    mixed: raw.mixed,
    negative: raw.negative,
    counted: raw.counted,
    neutral: raw.neutral,
    sources: report.perception.detail.uniqueSources,
    positiveEvidence: ids(report.perception.praise),
    negativeEvidence: ids(report.perception.complaints),
  };
}

export interface MapPoint {
  name: string;
  audited: boolean;
  visibility: number;
  sentiment: number;
  opinions: number;
  evidenceIds: string[];
}

/** Brands with both scores are placed; the rest are listed with the reason, never placed at a guessed position. */
export function perceptualMap(report: Report): { points: MapPoint[]; unplaced: { name: string; reason: string }[] } {
  const points: MapPoint[] = [];
  const unplaced: { name: string; reason: string }[] = [];
  for (const row of report.competitors.rows) {
    const vis = row.visibility.status === 'scored' ? row.visibility.score : null;
    const sent = row.sentiment.status === 'scored' ? row.sentiment.score : null;
    if (vis === null || sent === null) {
      const missing = vis === null ? row.visibility : row.sentiment;
      const reason = 'reason' in missing && missing.reason ? missing.reason : vis === null ? 'No Gemini visibility score.' : 'No sentiment score.';
      unplaced.push({ name: row.name, reason });
      continue;
    }
    // Format 13: the audited brand is placed from its review pages, like its rivals, and cites those pages.
    const reviewBasis = report.competitors.sentimentBasis === 'review_pages';
    const evidenceIds = !row.isAuditedBrand
      ? report.evidence.filter((e) => e.competitor === row.name).map((e) => e.id)
      : reviewBasis
        ? report.evidence.filter((e) => e.kind === 'review' && !e.competitor).map((e) => e.id)
        : [...new Set([...report.perception.praise, ...report.perception.complaints].flatMap((t) => t.evidenceIds))];
    const opinions = row.isAuditedBrand && !reviewBasis ? report.perception.detail.raw.counted : row.sentimentSample;
    points.push({ name: row.name, audited: row.isAuditedBrand, visibility: vis, sentiment: sent, opinions, evidenceIds });
  }
  return { points, unplaced };
}

/** "uncertain": the evidence could not be judged, so the item is neither counted as answered nor as missing. */
export type QuestionState = 'answered' | 'partial' | 'missing' | 'uncertain';

export interface DiscoverabilityRow {
  item: ChecklistItem;
  state: QuestionState;
}

/** Content words of a buyer question, without the brand's name, for spotting the same question asked twice. */
function questionWords(text: string, brand: string): Set<string> {
  const stop = new Set(['the', 'and', 'for', 'are', 'is', 'do', 'does', 'what', 'which', 'how', 'can', 'any', 'these', 'this', 'their', 'its', 'products', 'product', 'brand', 'brands', 'with', 'from', 'about', 'there', 'they', 'or', 'of', 'to', 'in', 'on', 'a', 'an', 'my', 'i', 'it', 'be']);
  const own = new Set(brand.toLowerCase().split(/[^a-z0-9]+/));
  return new Set(text.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !stop.has(w) && !own.has(w)).map((w) => w.replace(/s$/, '')));
}

/**
 * The same question asked twice (a category question and a customer's: "Are the products suitable for sensitive
 * skin?" and "Are Aesop products suitable for sensitive or acne-prone skin?", Aesop acceptance audit, 25 Dec 2026):
 * true when every content word of the shorter (at least two) is in the longer.
 */
export function sameBuyerQuestion(a: string, b: string, brand: string): boolean {
  const [x, y] = [questionWords(a, brand), questionWords(b, brand)].sort((p, q) => p.size - q.size);
  return x.size >= 2 && [...x].every((w) => y.has(w));
}

const STATE_ORDER: Record<QuestionState, number> = { missing: 0, partial: 1, uncertain: 2, answered: 3 };

export function discoverability(report: Report): { rows: DiscoverabilityRow[]; answered: number; partial: number; missing: number } {
  const all = report.contentGap.detail.checklist.map((item) => {
    const cls = evidenceClass(item);
    const state: QuestionState = cls === 'clear' ? 'answered' : cls === 'touched_on' ? 'partial' : cls === 'uncertain' ? 'uncertain' : 'missing';
    return { item, state };
  });
  // Duplicates are merged into one row. The customer's wording is kept (it says customers raised it), with the
  // weaker of the two site readings, so a merged row never shows more coverage than either check found.
  const rows: typeof all = [];
  for (const row of all) {
    const twin = rows.findIndex((r) => sameBuyerQuestion(r.item.text, row.item.text, report.brand));
    if (twin === -1) {
      rows.push(row);
      continue;
    }
    const kept = rows[twin];
    const item = row.item.source === 'customer_concern' && kept.item.source !== 'customer_concern' ? row.item : kept.item;
    const state = STATE_ORDER[row.state] < STATE_ORDER[kept.state] ? row.state : kept.state;
    const from = state === row.state ? row.item : kept.item;
    rows[twin] = { item: { ...from, id: item.id, source: item.source, text: item.text }, state };
  }
  return {
    rows,
    answered: rows.filter((r) => r.state === 'answered').length,
    partial: rows.filter((r) => r.state === 'partial').length,
    missing: rows.filter((r) => r.state === 'missing').length,
  };
}

/** Per counted question: the brand Gemini named first. Used for "category entry points". */
export function entryPoints(report: Report): { question: string; intent: string; first: string | null; audited: boolean }[] {
  return report.visibility.detail.rows
    .filter((r) => r.state === 'counted')
    .map((r) => {
      const first = r.topBrands[0] ?? null;
      return { question: r.question, intent: r.intent, first, audited: first !== null && first.toLowerCase() === report.brand.toLowerCase() };
    });
}

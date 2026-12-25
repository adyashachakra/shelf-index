// Data for the report's visual modules (share of voice, opinion circles, perceptual map, product
// discoverability). Every value here is read from the saved report. Nothing is estimated or filled in:
// when a report does not hold a value, the visual says so instead of drawing it.

import type { ChecklistItem, Report } from '../types';
import { evidenceClass } from '../evidence/relevance';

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
    for (const rec of answer.recommendations ?? []) {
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
    const evidenceIds = row.isAuditedBrand
      ? [...new Set([...report.perception.praise, ...report.perception.complaints].flatMap((t) => t.evidenceIds))]
      : report.evidence.filter((e) => e.competitor === row.name).map((e) => e.id);
    points.push({ name: row.name, audited: row.isAuditedBrand, visibility: vis, sentiment: sent, opinions: row.isAuditedBrand ? report.perception.detail.raw.counted : row.sentimentSample, evidenceIds });
  }
  return { points, unplaced };
}

/** "uncertain": the evidence could not be judged, so the item is neither counted as answered nor as missing. */
export type QuestionState = 'answered' | 'partial' | 'missing' | 'uncertain';

export interface DiscoverabilityRow {
  item: ChecklistItem;
  state: QuestionState;
}

export function discoverability(report: Report): { rows: DiscoverabilityRow[]; answered: number; partial: number; missing: number } {
  const rows = report.contentGap.detail.checklist.map((item) => {
    const cls = evidenceClass(item);
    const state: QuestionState = cls === 'clear' ? 'answered' : cls === 'touched_on' ? 'partial' : cls === 'uncertain' ? 'uncertain' : 'missing';
    return { item, state };
  });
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

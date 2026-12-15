// The 12-page report (approved prototype structure), computed from a saved report.
//
// Every figure and every sentence here is read or derived from the report itself. Headlines and
// "why it matters" lines are rules over the measured values: they state what the numbers show and
// never a cause, a sales effect or anything the audit did not measure. Citations are numbered in
// the order they are first used and resolved in the evidence appendix.

import type { ChecklistItem, Report } from '../types';
import { discoverability, opinionSplit, perceptualMap, shareOfVoice, type QuestionState } from './visuals';

export const PAGE_TITLES = [
  'Cover',
  'Executive summary',
  'Brand at a glance',
  'AI visibility and share of voice',
  'Category entry points',
  'Voice of the buyer',
  'Trust and the decision journey',
  'Product discoverability',
  'Competitive landscape',
  'Positioning and opportunities',
  'Recommendations and plan',
  'Method, limits and what is next',
] as const;

const RETENTION_DAYS = 7;

/* ---------------- citations ---------------- */

export interface Citation {
  n: number;
  label: string;
  url?: string;
  detail?: string;
}

export class Cites {
  private byKey = new Map<string, Citation>();
  readonly list: Citation[] = [];
  constructor(private report: Report) {}

  /** Number for an evidence id (E…, G1…, GP, GS). Unknown ids get no number. */
  ev(id: string): number | null {
    if (this.byKey.has(id)) return this.byKey.get(id)!.n;
    const r = this.report;
    const item = r.evidence.find((e) => e.id === id);
    let c: Omit<Citation, 'n'> | null = null;
    if (item) {
      const kind = item.kind.replace(/_/g, ' ');
      c = { label: `${item.domain}${item.title ? `, ${item.title}` : ''}`, url: item.url, detail: kind };
    } else {
      const ans = r.answers.find((a) => a.id === id);
      if (ans) c = { label: `Gemini answer ${id.replace('G', '')}: "${ans.question}"`, detail: ans.askedAt ? `asked ${ans.askedAt.slice(0, 10)}` : undefined };
      else if (id === 'GP') c = { label: `Gemini's description of ${r.brand}` };
      else if (id === 'GS') c = { label: "Gemini's answer to the signature-claim question" };
    }
    if (!c) return null;
    return this.add(id, c);
  }

  /** Number for a quoted page on the brand's site (or another page) that has no evidence id. */
  page(url: string, label: string, quote?: string): number {
    return this.byKey.get(`url:${url}`)?.n ?? this.add(`url:${url}`, { label, url, detail: quote ? `"${quote}"` : undefined });
  }

  many(ids: string[], max = 3): number[] {
    const out: number[] = [];
    for (const id of ids) {
      const n = this.ev(id);
      if (n !== null && !out.includes(n)) out.push(n);
      if (out.length >= max) break;
    }
    return out;
  }

  private add(key: string, c: Omit<Citation, 'n'>): number {
    const cite = { ...c, n: this.list.length + 1 };
    this.byKey.set(key, cite);
    this.list.push(cite);
    return cite.n;
  }
}

/* ---------------- helpers ---------------- */

const lc = (s: string) => s.toLowerCase();
const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);

export function keptUntil(report: Report): string {
  const t = Date.parse(report.createdAt);
  if (Number.isNaN(t)) return '';
  return new Date(t + RETENTION_DAYS * 86_400_000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export function auditDate(report: Report): string {
  const t = Date.parse(report.createdAt);
  return Number.isNaN(t) ? report.createdAt : new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export function scoreOf(m: { status: string; score?: number }): number | null {
  return m.status === 'scored' && typeof m.score === 'number' ? m.score : null;
}

/** Which brand Gemini named first for each counted question, and where the audited brand placed. */
export function entryRows(report: Report) {
  return report.visibility.detail.rows
    .filter((r) => r.state !== 'no_answer')
    .map((r) => {
      const first = r.topBrands[0] ?? null;
      let status: string;
      if (r.state === 'excluded') status = 'Not counted: outside the range';
      else if (r.placement?.kind === 'recommended') status = r.placement.position === 1 ? 'Named first' : `Named ${ordinal(r.placement.position)}`;
      else if (r.placement?.kind === 'mentioned') status = 'Mentioned, not recommended';
      else if (r.placement?.kind === 'cautioned') status = 'Cautioned against';
      else status = 'Not named';
      return { question: r.question, intent: r.intent, first, status, own: first !== null && lc(first) === lc(report.brand), counted: r.state === 'counted', answerId: r.answerId };
    });
}

function ordinal(n: number): string {
  return n === 2 ? 'second' : n === 3 ? 'third' : `${n}th`;
}

/** The situations each brand is named first for ("Owns"). */
export function owns(report: Report): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const r of entryRows(report)) {
    if (!r.counted || !r.first) continue;
    const key = lc(r.first);
    out.set(key, [...(out.get(key) ?? []), r.intent]);
  }
  return out;
}

/* ---------------- page-level reasoning ---------------- */

export function executiveHeadline(report: Report): string {
  const d = report.disconnect;
  if (d.status !== 'assessed') return 'The scores cannot yet be compared';
  if (d.direction === 'ai_under') return 'Liked by people, under-recommended by AI';
  if (d.direction === 'ai_over') return 'Recommended by AI more than people rate it';
  return 'People and AI broadly agree';
}

/** The diagnosis: what the measured values show together, with the limits stated. Never a cause. */
export function diagnosis(report: Report): string[] {
  const out: string[] = [];
  const vis = scoreOf(report.visibility.metric);
  const per = scoreOf(report.perception.metric);
  const v = report.visibility.detail;
  const o = opinionSplit(report);
  const d = discoverability(report);
  if (per !== null) out.push(`${report.brand} scores ${per} of 100 with the people who discuss it: ${o.positive} of ${o.counted} counted opinions are positive.`);
  if (vis !== null) out.push(`Gemini named it in ${v.appearances} of ${v.counted} counted shopper questions (visibility ${vis}).`);
  if (per !== null && vis !== null) {
    if (per - vis >= 20) out.push('The evidence points to a visibility gap more than a reputation gap: the people who talk about the brand mostly like it, but AI answers rarely put it forward.');
    else if (vis - per >= 20) out.push('The evidence points to a reputation risk: AI answers put the brand forward more readily than the people who discuss it rate it.');
    else out.push('Visibility and perception are within 20 points of each other, so neither stands out as the main constraint.');
  }
  if (d.rows.length > 0) {
    const rivalFirst = rankedGaps(report).filter((g) => g.rival).length;
    out.push(
      `The brand's own pages leave ${d.missing} of ${d.rows.length} buyer questions unanswered${rivalFirst ? `, ${rivalFirst} of them questions where Gemini names a rival first` : ''}.`,
    );
  }
  out.push('These are single-audit estimates from public samples; nothing here measures sales or conversion.');
  return out;
}

export interface GapRow {
  item: ChecklistItem;
  state: QuestionState;
  why: string;
  rival: string | null;
  named: boolean | null;
}

/** Buyer questions, gaps first; among gaps, those where a rival is named first come first. */
export function rankedGaps(report: Report): GapRow[] {
  const firstByQuestion = new Map(entryRows(report).map((r) => [lc(r.question), r.own ? null : r.first]));
  const rows = discoverability(report).rows.map(({ item, state }) => ({
    item,
    state,
    why: item.source === 'customer_concern' ? 'Raised by customers in the evidence' : `Shopper intent: ${intentOf(report, item.text)}`,
    rival: item.source === 'category_question' ? (firstByQuestion.get(lc(item.text)) ?? null) : null,
    named: item.geminiNamedBrand ?? null,
  }));
  const order: Record<QuestionState, number> = { missing: 0, partial: 1, uncertain: 2, answered: 3 };
  return rows.sort((a, b) => order[a.state] - order[b.state] || Number(!!b.rival) - Number(!!a.rival));
}

function intentOf(report: Report, question: string): string {
  return report.visibility.detail.rows.find((r) => lc(r.question) === lc(question))?.intent ?? 'category question';
}

export function shareHeadline(report: Report): string {
  const { rows } = shareOfVoice(report);
  const own = rows.find((r) => r.audited);
  const top = rows.find((r) => !r.audited);
  if (!own || !top) return 'Who Gemini recommends';
  if (own.mentions === 0) return 'Rivals take every mention';
  if (own.mentions >= top.mentions) return `${report.brand} leads the recommendations`;
  return `${top.brand} takes ${top.pct}% of mentions, ${report.brand} ${own.pct}%`;
}

export function audienceHeadline(report: Report): string {
  const o = opinionSplit(report);
  if (o.counted === 0) return 'Too few opinions to read';
  const share = pct(o.positive, o.counted);
  const praise = report.perception.praise[0]?.label;
  const complaint = report.perception.complaints[0]?.label;
  const lead = share >= 60 ? 'Mostly positive' : share >= 40 ? 'Divided' : 'Mostly critical';
  if (praise && complaint) return `${lead}: praise for ${lc(praise)}, complaints about ${lc(complaint)}`;
  if (praise) return `${lead}: praise centres on ${lc(praise)}`;
  return `${lead}; no theme has yet met the two-source rule`;
}

export function competitiveHeadline(report: Report): string {
  const { points } = perceptualMap(report);
  const me = points.find((p) => p.audited);
  if (!me || points.length < 2) return 'Too few brands placed to compare';
  const n = points.length;
  const likedRank = points.filter((p) => p.sentiment > me.sentiment).length + 1;
  const seenRank = points.filter((p) => p.visibility > me.visibility).length + 1;
  const rank = (r: number, word: string) => (r === 1 ? `${word === 'liked' ? 'Best' : 'Most'} ${word}` : r === n ? `Least ${word}` : `${ordinalWord(r)} most ${word}`);
  const liked = rank(likedRank, 'liked');
  const seen = rank(seenRank, 'seen').toLowerCase();
  return `${liked}, ${seen}, of ${n} brands placed`;
}

function ordinalWord(n: number): string {
  return ['', 'First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth'][n] ?? `${n}th`;
}

/** One line per placed brand, from its two numbers and the labelled midlines. No causes. */
export function mapReading(v: number, s: number): string {
  const seen = v >= 50;
  const liked = s >= SENTIMENT_MID;
  if (liked && seen) return 'Liked and recommended';
  if (liked) return 'Liked, but rarely put forward by AI';
  if (seen) return 'Put forward by AI more than it is liked';
  return 'Neither often recommended nor strongly liked';
}

/** The prototype's map: sentiment runs 40 to 100, so the horizontal midline sits at about 72. */
export const SENTIMENT_MIN = 40;
export const SENTIMENT_MID = 72;

export function trustSignals(report: Report) {
  const claims = report.claims;
  const sup = claims.filter((c) => c.verdict === 'supported').length;
  const con = claims.filter((c) => c.verdict === 'contradicted').length;
  const s = report.perception.detail.sample.read;
  return {
    claims: { total: claims.length, supported: sup, contradicted: con, unverified: claims.length - sup - con },
    reviews: s.reviews,
    videos: s.videos,
    comments: s.comments,
    discussions: s.discussions,
    sponsored: report.perception.detail.sponsoredItems.length,
  };
}

/** Suggested order: priority first, then lower effort. Labelled as a suggestion, not a confirmed plan. */
export function suggestedOrder(report: Report) {
  const effort = { Low: 0, Medium: 1, High: 2 } as const;
  return [...report.fixes].sort((a, b) => a.priority - b.priority || effort[a.effort] - effort[b.effort]);
}

export { opinionSplit, perceptualMap, shareOfVoice, discoverability };

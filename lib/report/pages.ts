// The 12-page report (approved prototype structure), computed from a saved report.
//
// Every figure and every sentence here is read or derived from the report itself. Headlines and
// "why it matters" lines are rules over the measured values: they state what the numbers show and
// never a cause, a sales effect or anything the audit did not measure. Citations are numbered in
// the order they are first used and resolved in the evidence appendix.

import { whereToBuy } from './retailers';
import { isBrandNamedSubdomain, isMarketplaceDomain } from '../evidence/normalize';
import type { BetweenLinesCheck, CategoryQuestion, ChecklistItem, ClaimCheck, FixItem, Report, Theme } from '../types';
import { sisterBrandsOf, visibilitySplit } from '../audit/brand-plan';
import { rivalCounts, type RivalCounts } from '../scoring/competitors';
import { sameBrand } from '../evidence/brand-match';
import { MARKET_DISCLOSURE } from './disclosures';
import { listIsStrength } from './diagnosis';
import { voiceGap } from './voices';
export { voiceGap, VOICE_GAP, type VoiceGap } from './voices';
import { AUDIENCE_KINDS, sourceKeyById, sourceTally, tallyItems, tallyText, type SourceTally } from './sources';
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

/* ---------------- citations ---------------- */

export interface Citation {
  n: number;
  label: string;
  /** A short, complete name for the page's cite line ("Gemini answer 1", a domain). Never a clipped label. */
  brief: string;
  /** When a Gemini answer was given (ISO). Shown in the visitor's own time zone. */
  askedAt?: string;
  /** What the cited item is, so a citation can be checked against the claim it sits on. */
  kind: CiteKind;
  /** The evidence id or page address this citation stands for. */
  key: string;
  url?: string;
  detail?: string;
}

/** gemini: a Gemini answer or description; audience: what people say; site: the brand's own pages; other: anything else. */
export type CiteKind = 'gemini' | 'audience' | 'site' | 'other';

export class Cites {
  private byKey = new Map<string, Citation>();
  private keys: Map<string, string> | undefined;
  readonly list: Citation[] = [];
  constructor(private report: Report) {}

  /** Number for an evidence id (E…, G1…, GP, GS). Unknown ids get no number. */
  ev(id: string): number | null {
    if (this.byKey.has(id)) return this.byKey.get(id)!.n;
    const r = this.report;
    const item = r.evidence.find((e) => e.id === id);
    let c: Omit<Citation, 'n' | 'key'> | null = null;
    if (item) {
      const kind = item.kind.replace(/_/g, ' ');
      const ck: CiteKind = item.kind === 'site_page' ? 'site' : AUDIENCE_KINDS.has(item.kind) ? 'audience' : 'other';
      c = { label: `${item.domain}${item.title ? `, ${wholeTitle(item.title)}` : ''}`, brief: hostOf(item.url) || item.domain, url: item.url, detail: kind, kind: ck };
    } else {
      const ans = r.answers.find((a) => a.id === id);
      if (ans) c = { label: `Gemini answer ${id.replace('G', '')}: "${ans.question}"`, brief: `Gemini answer ${id.replace('G', '')}`, askedAt: ans.askedAt || undefined, kind: 'gemini' };
      else if (id === 'GP') c = { label: `Gemini's description of ${r.brand}, its answer to the brand profile question ("What do you know about ${r.brand}?")`, brief: `Gemini's description of ${r.brand}`, kind: 'gemini' };
      else if (id === 'GS') c = { label: "Gemini's answer to the signature-claim question", brief: 'Gemini signature-claim answer', kind: 'gemini' };
    }
    if (!c) return null;
    return this.add(id, c);
  }

  /** Number for a quoted page on the brand's site (or another page) that has no evidence id. */
  page(url: string, label: string, quote?: string): number {
    const whole = quote ? wholeOrNothing(quote) : '';
    const domain = (this.report.contentGap.detail.domain ?? '').replace(/^www\./, '');
    const onSite = domain !== '' && (hostOf(url) === domain || hostOf(url).endsWith(`.${domain}`));
    return this.byKey.get(`url:${url}`)?.n ?? this.add(`url:${url}`, { label, brief: hostOf(url) || label, url, detail: whole ? `"${whole}"` : undefined, kind: onSite ? 'site' : 'other' });
  }

  many(ids: string[], max = 3): number[] {
    const out: number[] = [];
    // One citation per independent source: a video and its own comments (or two pages of one site) are one source,
    // so citing both read as two sources (Aesop acceptance audit, 25 Dec 2026, the page 10 risk box).
    // Only what people say is collapsed; the brand's own pages are cited one by one, as each answers its own question.
    this.keys ??= sourceKeyById(this.report.evidence.filter((e) => AUDIENCE_KINDS.has(e.kind)));
    const seen = new Set<string>();
    for (const id of ids) {
      const key = this.keys.get(id);
      if (key && seen.has(key)) continue;
      if (key) seen.add(key);
      const n = this.ev(id);
      if (n !== null && !out.includes(n)) out.push(n);
      if (out.length >= max) break;
    }
    return out;
  }

  private add(key: string, c: Omit<Citation, 'n' | 'key'>): number {
    const cite = { ...c, key, n: this.list.length + 1 };
    this.byKey.set(key, cite);
    this.list.push(cite);
    return cite.n;
  }
}

/* ---------------- helpers ---------------- */

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

const NUMBER_WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

/** "Two moves", "One move": a heading that states a count always states the number of items shown. */
export function countWord(n: number, noun: string, plural = `${noun}s`): string {
  return `${NUMBER_WORDS[n] ?? String(n)} ${n === 1 ? noun : plural}`;
}

/** "1 video", "4 videos": a number with its noun in the right number (quality pass, 25 Dec 2026). */
export function nOf(n: number, noun: string, plural = `${noun}s`): string {
  return `${n} ${n === 1 ? noun : plural}`;
}

/**
 * Whole sentences only, up to about `max` characters. The first sentence is always kept whole, however long:
 * the report never shows a sentence cut short. A stored text that an earlier step already cut ("…") loses its
 * unfinished last sentence.
 */
export function wholeSentences(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  const sentences = clean.match(/[^.!?]+[.!?]+(?:["'”’)]+)?(?=\s|$)/g)?.map((x) => x.trim()) ?? [];
  if (sentences.length === 0) return /…$|\.\.\.$/.test(clean) ? '' : clean;
  let out = '';
  for (const s of sentences) {
    if (out && out.length + 1 + s.length > max) break;
    out = out ? `${out} ${s}` : s;
  }
  return out;
}

/** A stored quote shown whole, or not at all if an earlier step cut it short and no whole sentence remains. */
export function wholeOrNothing(text: string): string {
  const t = text.trim();
  if (!/…$|\.\.\.$/.test(t)) return t;
  return wholeSentences(t, Infinity);
}

/**
 * A title (or short label) an earlier step cut with "…" is shown up to its last natural break (a dash, colon,
 * comma, or a joining word such as "and" or "due to"), so it ends on a complete phrase. With no usable break it
 * keeps its whole words and drops the cut-off ending. Uncut text is returned unchanged.
 */
export function wholeTitle(text: string): string {
  const t = text.trim();
  if (!/(…|\.\.\.)$/.test(t)) return t;
  const body = t.replace(/\s*(…|\.\.\.)$/, '');
  const breaks = [' - ', ' – ', ' | ', ': ', ', ', '; ', ' and ', ' due to '];
  let cut = -1;
  for (const b of breaks) {
    const i = body.toLowerCase().lastIndexOf(b);
    if (i > cut) cut = i;
  }
  if (cut >= body.length * 0.4) return body.slice(0, cut).replace(/[\s,;:–|-]+$/, '');
  return body.replace(/\s+\S*$/, '');
}

const lc = (s: string) => s.toLowerCase();
const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);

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
      // A brand-specific question's intent is only its shopping moment ("discovery"), which says little and repeats, so
      // the situation shown is the question itself (Aesop acceptance audit, 25 Dec 2026).
      const kind = report.answers.find((a) => a.id === r.answerId)?.kind;
      const label = kind === 'brand_specific' ? r.question : r.intent.charAt(0).toUpperCase() + r.intent.slice(1);
      return { question: r.question, intent: r.intent, label, specific: kind === 'brand_specific', first, status, own: first !== null && lc(first) === lc(report.brand), counted: r.state === 'counted', answerId: r.answerId };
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
    out.set(key, [...(out.get(key) ?? []), r.specific ? 'brand-specific' : r.intent]);
  }
  // Brand-specific questions are counted, not listed one by one under the same word.
  for (const [key, list] of out) {
    const n = list.filter((x) => x === 'brand-specific').length;
    if (n > 0) out.set(key, [...list.filter((x) => x !== 'brand-specific'), nOf(n, 'brand-specific question')]);
  }
  return out;
}

/* ---------------- page-level reasoning ---------------- */

/** Perception at or above this reads as "people like it" in the verdict; below it, people have doubts. */
export const LIKED_FROM = 60;
/** Gemini API recommendation visibility at or above this reads as "Gemini recommends it" (the map's midline). */
export const RECOMMENDED_FROM = 50;
/** Fewer counted opinions than this: "few people talk about it". */
export const FEW_OPINIONS = 15;

/**
 * The verdict, in plain words (Adyasha Chakra, 16 Dec 2026), on the cover and as the page 2 headline. It never says
 * more than the numbers: "doesn't bring it up" only when Gemini named the brand in none of the counted answers,
 * "few people talk about it" only when few opinions were counted. Until other AIs are added it names Gemini, never
 * "AI" (her decision, 17 Dec 2026).
 */
/**
 * How often Gemini names the brand, by the number of counted answers that name it (Adyasha Chakra, 18 Dec 2026):
 * 0 "doesn't bring it up", 1 to 2 "rarely", 3 to 4 "sometimes", 5 or more "recommends it often". The verdict, the
 * page 4 headline and the page 7 headline all read this one word, so they cannot disagree.
 */
export type GeminiFrequency = 'never' | 'rarely' | 'sometimes' | 'often';
export function geminiFrequency(report: Report): GeminiFrequency | null {
  const v = report.visibility.detail;
  if (scoreOf(report.visibility.metric) === null || v.counted === 0) return null;
  const n = v.appearances;
  return n === 0 ? 'never' : n <= 2 ? 'rarely' : n <= 4 ? 'sometimes' : 'often';
}
export const FREQUENCY_PHRASE: Record<GeminiFrequency, string> = {
  never: "doesn't bring it up",
  rarely: 'rarely brings it up',
  sometimes: 'sometimes brings it up',
  often: 'recommends it often',
};

/**
 * True when Gemini named the brand in brand-specific questions only, and in none of the generic ones. The
 * brand-specific questions are built from the brand's own profile, so being named there is not the same as Gemini
 * recommending the brand in general (Aesop acceptance audit, 25 Dec 2026: 0 of 3 generic, 5 of 5 brand-specific).
 */
export function namedOnlyInBrandSpecific(report: Report): boolean {
  const s = visibilitySplitOf(report);
  return !!s && s.generic.counted > 0 && s.generic.named === 0 && s.specific.named > 0;
}
export const SPECIFIC_ONLY_PHRASE = 'only names it in its niche';

/** How often Gemini names the brand, as the words after "Gemini", qualified when only brand-specific questions did. */
export function geminiPhrase(report: Report): string | null {
  const f = geminiFrequency(report);
  if (f === null) return null;
  return namedOnlyInBrandSpecific(report) ? SPECIFIC_ONLY_PHRASE : FREQUENCY_PHRASE[f];
}

/**
 * Who the counted opinions come from, in the verdict's words (Brightland audit, 28 Dec 2026): when every counted opinion
 * is from a publication, the report says "publications", never "people".
 */
export function publicationsOnly(report: Report): boolean {
  const v = report.perception.detail.byVoice;
  return !!v && v.publication > 0 && v.customer === 0 && v.creator === 0 && (v.unclear ?? 0) === 0;
}
export function voiceWords(report: Report): { who: string; Who: string; discussIt: string; discussBrand: string; fewTalk: string } {
  return publicationsOnly(report)
    ? { who: 'publications', Who: 'Publications', discussIt: 'the publications that cover it', discussBrand: 'the publications that cover the brand', fewTalk: 'Few publications cover it' }
    : { who: 'people', Who: 'People', discussIt: 'the people who discuss it', discussBrand: 'the people who discuss the brand', fewTalk: 'Few people talk about it' };
}

export function executiveHeadline(report: Report): string {
  const w = voiceWords(report);
  const per = scoreOf(report.perception.metric);
  const f0 = geminiFrequency(report);
  // Named only in brand-specific questions is never called "often" (or "sometimes"): it reads as its own case.
  const specificOnly = namedOnlyInBrandSpecific(report);
  const f = specificOnly && f0 ? 'rarely' : f0;
  // Too few opinions for a score is itself the finding "few people talk about it": the approved line is used, so a
  // small brand's verdict still says what Gemini did instead of only "not enough evidence" (quality pass, 25 Dec 2026).
  const fewForScore = per === null && report.perception.metric.status === 'insufficient';
  if (f === null || (per === null && !fewForScore)) return 'Not enough evidence yet to compare people and Gemini';
  const phrase = specificOnly ? SPECIFIC_ONLY_PHRASE : FREQUENCY_PHRASE[f];
  if (per !== null && per >= LIKED_FROM) return `${w.Who} like it. Gemini ${phrase}.`;
  if (fewForScore || report.perception.detail.raw.counted < FEW_OPINIONS) {
    if (f === 'never') return `${w.fewTalk}, and Gemini doesn't either.`;
    return f === 'often' ? `${w.fewTalk}, but Gemini recommends it often.` : `${w.fewTalk}, and Gemini ${phrase}.`;
  }
  return f === 'often' ? `Gemini recommends it often. ${w.Who} have doubts.` : `${w.Who} have doubts, and Gemini ${phrase}.`;
}

export type ClaimKind = 'people' | 'ai' | 'site' | 'people+ai' | 'none';

/** The diagnosis as sentences, each with the evidence for that sentence only (never another sentence's sources). */
export function diagnosisParts(report: Report): { text: string; claim: ClaimKind; ids: string[] }[] {
  const texts = diagnosis(report);
  const people = [...new Set([...report.perception.praise, ...report.perception.complaints].flatMap((t) => t.evidenceIds))];
  const answers = report.visibility.detail.rows.filter((r) => r.state === 'counted').map((r) => r.answerId);
  const sitePages = report.evidence.filter((e) => e.kind === 'site_page').map((e) => e.id);
  return texts.map((text) => {
    if (/counted opinions are positive/.test(text)) return { text, claim: 'people' as const, ids: people };
    if (/^Gemini named it in/.test(text)) return { text, claim: 'ai' as const, ids: answers };
    if (/^The brand's own pages/.test(text)) return { text, claim: 'site' as const, ids: sitePages };
    return { text, claim: 'none' as const, ids: [] };
  });
}

/** The diagnosis: what the measured values show together, with the limits stated. Never a cause. */
export function diagnosis(report: Report): string[] {
  const out: string[] = [];
  const vis = scoreOf(report.visibility.metric);
  const per = scoreOf(report.perception.metric);
  const v = report.visibility.detail;
  const o = opinionSplit(report);
  const d = discoverability(report);
  if (per !== null) out.push(`${report.brand} scores ${per} of 100 with ${voiceWords(report).discussIt}: ${o.positive} of ${o.counted} counted opinions are positive.`);
  if (vis !== null) out.push(`Gemini named it in ${v.appearances} of ${v.counted} counted shopper questions (visibility ${vis}).`);
  // The contrast between perception and visibility is stated once, on its own line (contrastLine), never as a
  // difference in points: the two scores measure different things on different scales (quality pass, 25 Dec 2026).
  if (d.rows.length > 0) {
    // Counted among the unanswered questions only, so the second number can never exceed the first.
    const rivalFirst = rankedGaps(report).filter((g) => g.state === 'missing' && g.rival).length;
    const rivalPart = rivalFirst === 0 ? '' : rivalFirst === d.missing ? `; on ${d.missing === 1 ? 'it' : `all ${d.missing}`}, Gemini names a rival first` : `; on ${rivalFirst} of them, Gemini names a rival first`;
    out.push(d.missing === 0 ? `The brand's own pages answer or touch on all ${d.rows.length} buyer questions checked.` : `The brand's own pages leave ${d.missing} of ${d.rows.length} buyer questions unanswered${rivalPart}.`);
  }
  out.push('These are single-audit estimates from public samples; nothing here measures sales or conversion.');
  return out;
}

/**
 * Perception and visibility side by side, in plain words, worked out from the scores at render time so that older
 * stored headlines ("than customer sentiment supports", "broadly in line") are not shown. The two scores are never
 * subtracted or matched in the text: they measure different things on different scales (quality pass, 25 Dec 2026).
 */
export function contrastLine(report: Report): string | null {
  const vis = scoreOf(report.visibility.metric);
  const per = scoreOf(report.perception.metric);
  const f = geminiFrequency(report);
  if (vis === null || per === null || f === null) return null;
  const people = per >= LIKED_FROM ? 'mostly like it' : per >= 40 ? 'are divided on it' : 'mostly have doubts about it';
  return `Perception ${per}, visibility ${vis}: ${voiceWords(report).discussBrand} ${people}, and Gemini ${geminiPhrase(report)}. The two scores measure different things, so they are set side by side, never subtracted.`;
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
    why: item.source === 'customer_concern' ? 'Raised by customers in the evidence' : item.source === 'site_question' ? 'A question a shopper may ask the brand' : `Shopper intent: ${intentOf(report, item.text)}`,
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
  // "Leads" only when Gemini names the brand at least sometimes, so page 4 never contradicts the verdict.
  const f = geminiFrequency(report);
  if (own.mentions >= top.mentions && namedOnlyInBrandSpecific(report)) return `${report.brand} gets the most mentions, all in the brand-specific questions`;
  if (own.mentions >= top.mentions && (f === 'sometimes' || f === 'often')) return `${report.brand} leads the recommendations`;
  if (own.mentions >= top.mentions) return `Gemini rarely brings up ${report.brand}, though no rival gets more mentions`;
  return `${top.brand} takes ${top.pct}% of mentions, ${report.brand} ${own.pct}%`;
}

/**
 * The themes shown in the report: those resting on at least two independent sources (lib/report/sources.ts),
 * which is the rule the report states. A theme whose excerpts all come from one source is not shown.
 */
export function shownThemes(report: Report): { praise: Theme[]; complaints: Theme[] } {
  const ok = (t: Theme) => sourceTally(t.evidenceIds, report.evidence).sources >= 2;
  return { praise: report.perception.praise.filter(ok), complaints: report.perception.complaints.filter(ok) };
}

export function themeTally(report: Report, ids: string[]): SourceTally {
  return sourceTally(ids, report.evidence);
}

/** "2 excerpts from 1 independent source" for any list of evidence ids, under the one counting rule. */
export function tallyFor(report: Report, ids: string[]): string {
  return tallyText(sourceTally(ids, report.evidence));
}

/** Independent sources across the saved opinions read about the brand (customer, creator and publication material). */
export function opinionSources(report: Report): SourceTally {
  return tallyItems(report.evidence.filter((e) => AUDIENCE_KINDS.has(e.kind) && !e.competitor));
}

/**
 * True when complaints are shown but no counted opinion is negative. A complaint theme may only rest on items
 * labelled negative or mixed (lib/evidence/themes.ts), so here every complaint comes from mixed opinions.
 */
export function complaintsFromMixedOnly(report: Report): boolean {
  return opinionSplit(report).negative === 0 && shownThemes(report).complaints.length > 0;
}

/**
 * The page 6 lead word, from the perception score with the same bands as the verdict and the contrast line (60 and
 * 40), so the pages agree. Before the quality pass it used the share of positive opinions alone, and called 9
 * positive, 7 mixed and 7 negative "Mostly critical".
 */
export function audienceLead(report: Report): 'Mostly positive' | 'Divided' | 'Mostly critical' | null {
  const per = scoreOf(report.perception.metric);
  if (per === null) return null;
  return per >= LIKED_FROM ? 'Mostly positive' : per >= 40 ? 'Divided' : 'Mostly critical';
}

export function audienceHeadline(report: Report): string {
  const o = opinionSplit(report);
  if (o.counted === 0) return 'Too few opinions to read';
  // No score, no reading: "Divided" or "Mostly positive" on a handful of opinions overstates them (quality pass).
  if (report.perception.metric.status !== 'scored') return `Too few opinions for a reading: ${nOf(o.counted, 'opinion')} counted`;
  const { praise: p, complaints: c } = shownThemes(report);
  const praise = p[0]?.label;
  const complaint = c[0]?.label;
  const lead = audienceLead(report)!;
  if (praise && complaint && complaintsFromMixedOnly(report)) return `${lead}: praise for ${lc(praise)}; the complaint about ${lc(complaint)} comes from mixed opinions`;
  if (praise && complaint) return `${lead}: praise for ${lc(praise)}, complaints about ${lc(complaint)}`;
  if (praise) return `${lead}: praise centres on ${lc(praise)}`;
  return `${lead}; no theme has yet met the two-source rule`;
}

/** Two scores this close (or closer) are called similar, never ranked (Adyasha Chakra, 17 Dec 2026). */
export const SIMILAR_WITHIN = 5;

/**
 * Where the audited brand stands among the brands placed, on one score. Brands within SIMILAR_WITHIN points of it are
 * level with it: the brand is ranked only against brands clearly above or below.
 */
function standing(me: number, others: number[]): 'all-similar' | 'top' | 'top-level' | 'bottom' | 'bottom-level' | 'middle' | 'middle-level' | number {
  const above = others.filter((x) => x - me > SIMILAR_WITHIN).length;
  const below = others.filter((x) => me - x > SIMILAR_WITHIN).length;
  const level = others.length - above - below;
  if (level === others.length) return 'all-similar';
  if (above === 0) return level ? 'top-level' : 'top';
  if (below === 0) return level ? 'bottom-level' : 'bottom';
  return level ? 'middle-level' : above + 1;
}

/**
 * True when the audited brand's sentiment in the competitor table rests on the same kind of source as its rivals'
 * (Adyasha Chakra, 26 Dec 2026: never rank "least liked" across different evidence types). Format 13 scores every
 * brand from one review search; an older report compares like with like only when the brand's own counted opinions
 * all came from review pages.
 */
export function sentimentComparable(report: Report): boolean {
  if (report.competitors.sentimentBasis === 'review_pages') return true;
  const c = report.perception.detail.sample?.counted;
  return !!c && c.discussions + c.videos + c.comments === 0;
}

export const NOT_LIKE_FOR_LIKE = 'Liking not ranked: different kinds of sources';

export function competitiveHeadline(report: Report): string {
  const { points } = perceptualMap(report);
  const me = points.find((p) => p.audited);
  if (!me || points.length < 2) return 'Too few brands placed to compare';
  const n = points.length;
  const rivals = points.filter((p) => !p.audited);
  const liked = sentimentComparable(report) ? standing(me.sentiment, rivals.map((p) => p.sentiment)) : null;
  const named = standing(me.visibility, rivals.map((p) => p.visibility));
  const likedText =
    liked === null ? NOT_LIKE_FOR_LIKE
    : liked === 'all-similar' ? 'Liked about as much as rivals'
    : liked === 'top' ? 'Best liked'
    : liked === 'top-level' ? 'Among the best liked'
    : liked === 'bottom' ? 'Least liked'
    : liked === 'bottom-level' ? 'Among the least liked'
    : liked === 'middle-level' ? 'In the middle for liking'
    : `${ordinalWord(liked as number)} most liked`;
  const namedText =
    named === 'all-similar' ? 'named by Gemini about as often as rivals'
    : named === 'top' ? 'named most by Gemini'
    : named === 'top-level' ? 'among the most named by Gemini'
    : named === 'bottom' ? 'named least by Gemini'
    : named === 'bottom-level' ? 'among the least named by Gemini'
    : named === 'middle-level' ? 'in the middle for Gemini mentions'
    : `${ordinalWord(named as number).toLowerCase()} most named by Gemini`;
  // Named only in brand-specific questions: the visibility ranking says so, since those questions were built around it.
  const qualifier = namedOnlyInBrandSpecific(report) && (named === 'top' || named === 'top-level') ? ' (niche only)' : '';
  return `${likedText}, ${namedText}${qualifier}, of ${n} brands placed`;
}

function ordinalWord(n: number): string {
  return ['', 'First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth'][n] ?? `${n}th`;
}

/**
 * One line per placed brand, from its two numbers and the map's labelled midlines. It states position only
 * (above, below or close to each midline), never "liked" or "not liked": the cover verdict has its own thresholds,
 * and a position word cannot contradict it. A score within SIMILAR_WITHIN points of its midline is "close to".
 */
export function mapReading(v: number, s: number): string {
  const pos = (x: number, mid: number) => (x - mid > SIMILAR_WITHIN ? 'above' : mid - x > SIMILAR_WITHIN ? 'below' : 'close to');
  const sent = pos(s, SENTIMENT_MID);
  const vis = pos(v, RECOMMENDED_FROM);
  if (sent === vis) return sent === 'close to' ? 'Close to both midlines' : `${sent === 'above' ? 'Above' : 'Below'} both midlines`;
  return `Sentiment ${sent} its midline; Gemini visibility ${vis} its midline`;
}

/** Rival sentiment resting on fewer counted opinions than this is flagged "small sample". */
export const SMALL_SAMPLE = 15;

/** The prototype's map: sentiment runs 40 to 100, so the horizontal midline sits at about 72. */
export const SENTIMENT_MIN = 40;
export const SENTIMENT_MID = 72;

/**
 * Page 7: names the weakest measured step of the journey. It compares the audit's own measures at each stage
 * (share of Gemini answers naming the brand, share of buyer questions the site answers or touches on). It does not
 * claim where real shoppers leave: no shopper behaviour is measured.
 */
export function journeyHeadline(report: Report): string {
  const v = report.visibility.detail;
  const d = discoverability(report);
  const discover = v.counted > 0 ? v.appearances / v.counted : null;
  const consider = d.rows.length > 0 ? (d.answered + d.partial) / d.rows.length : null;
  const discoverText = `Gemini names ${report.brand} in ${v.appearances} of ${v.counted} answers`;
  const considerText = `the site answers or touches on ${d.answered + d.partial} of ${d.rows.length} buyer questions`;
  if (discover === null && consider === null) return 'The decision journey could not be measured in this audit';
  // When neither step is clearly weaker, both measures are named, so the headline never singles one out by accident.
  if (discover !== null && consider !== null && Math.min(discover, consider) >= 0.5) return `Neither step is clearly weaker: ${discoverText}, and ${considerText}`;
  if (discover !== null && consider !== null && discover === consider) return `Both steps are equally weak: ${discoverText}, and ${considerText}`;
  if (consider === null || (discover !== null && discover <= consider)) {
    return discover! >= 0.5 ? `Neither step is clearly weaker: ${discoverText}` : `Discovery is the weakest step: ${discoverText}`;
  }
  return `The site is the weakest step: ${considerText}`;
}

export const HEADLINE_FINDINGS = ['AI visibility', 'Perception', 'Content gap', 'Competitors'] as const;
export type HeadlineFinding = (typeof HEADLINE_FINDINGS)[number];

/**
 * Which headline findings each fix answers, read from shared evidence ids, never from the fix's wording:
 *  - AI visibility: the counted Gemini answers;
 *  - Perception: the praise, complaint and concern evidence;
 *  - Content gap: the concern evidence and the brand's own pages;
 *  - Competitors: evidence about a rival, and the answers in which a rival is named first.
 */
export function findingsOfFix(report: Report, fix: FixItem): HeadlineFinding[] {
  const ids = new Set(fixEvidence(report, fix));
  const hit = (xs: Iterable<string>) => [...xs].some((x) => ids.has(x));
  const counted = report.visibility.detail.rows.filter((r) => r.state === 'counted');
  const p = report.perception;
  const concernIds = p.concerns.flatMap((c) => c.evidenceIds);
  const out: HeadlineFinding[] = [];
  if (hit(counted.map((r) => r.answerId))) out.push('AI visibility');
  if (hit([...p.praise, ...p.complaints].flatMap((t) => t.evidenceIds)) || hit(concernIds)) out.push('Perception');
  if (hit(concernIds) || hit(report.evidence.filter((e) => e.kind === 'site_page').map((e) => e.id))) out.push('Content gap');
  const rivalFirst = counted.filter((r) => r.topBrands[0] && lc(r.topBrands[0]) !== lc(report.brand)).map((r) => r.answerId);
  if (hit(report.evidence.filter((e) => e.competitor).map((e) => e.id)) || hit(rivalFirst)) out.push('Competitors');
  return out;
}

const STOP = new Set(['the', 'and', 'for', 'with', 'about', 'are', 'its', 'their', 'that', 'this', 'from', 'into', 'on', 'of', 'to', 'in', 'a', 'an', 'or', 'is', 'be', 'by', 'at', 'as', 'it', 'like', 'items', 'better']);
const words = (s: string) => new Set(lc(s).split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP.has(w)).map((w) => w.replace(/s$/, '')));

/**
 * The theme a fix is about: of the praise, complaint and concern themes that share evidence with the fix, the one
 * whose words match the fix's action best (then the most shared evidence). Null when no theme shares evidence.
 */
export function themeOfFix(report: Report, fix: FixItem): { label: string; evidenceIds: string[] } | null {
  const p = report.perception;
  const ids = new Set(fix.evidenceIds);
  const action = words(`${fix.action} ${fix.why}`);
  let best: { label: string; evidenceIds: string[] } | null = null;
  let bestScore = [-1, -1];
  for (const t of [...shownThemes(report).complaints, ...shownThemes(report).praise, ...p.concerns.map((c) => ({ label: c.label, evidenceIds: c.evidenceIds }))]) {
    const shared = t.evidenceIds.filter((id) => ids.has(id)).length;
    if (shared === 0) continue;
    const match = [...words(t.label)].filter((w) => action.has(w)).length;
    if (match > bestScore[0] || (match === bestScore[0] && shared > bestScore[1])) {
      best = { label: t.label, evidenceIds: t.evidenceIds };
      bestScore = [match, shared];
    }
  }
  return best;
}

/**
 * The evidence a fix is shown with: its own ids plus every source behind the theme it answers, so a fix always
 * cites the strongest evidence for its theme and shows the same count as the theme does on page 6.
 */
export function fixEvidence(report: Report, fix: FixItem): string[] {
  const theme = themeOfFix(report, fix);
  return [...new Set([...fix.evidenceIds, ...(theme?.evidenceIds ?? [])])];
}

/**
 * What a fix rests on, counted under the one rule: customer and reviewer excerpts and their independent
 * sources, then Gemini answers and the brand's own pages. Recomputed from the evidence ids, so it always
 * agrees with every other count in the report (the stored "evidence base" line used an older rule).
 */
export function restsOn(report: Report, fix: FixItem): string {
  const byId = new Map(report.evidence.map((e) => [e.id, e]));
  const ids = fixEvidence(report, fix);
  const audience = ids.filter((id) => AUDIENCE_KINDS.has(byId.get(id)?.kind as never));
  const answers = ids.filter((id) => !byId.has(id) && report.answers.some((a) => a.id === id)).length;
  const pages = ids.filter((id) => byId.get(id)?.kind === 'site_page').length;
  const other = ids.length - audience.length - answers - pages - ids.filter((id) => !byId.has(id) && !report.answers.some((a) => a.id === id)).length;
  const parts: string[] = [];
  if (audience.length) parts.push(`${tallyText(sourceTally(audience, report.evidence))} (customers or reviewers)`);
  if (answers) parts.push(`${answers} Gemini answer${answers === 1 ? '' : 's'}`);
  if (pages) parts.push(`${pages} page${pages === 1 ? '' : 's'} of the brand's own site`);
  if (other > 0) parts.push(`${other} other web source${other === 1 ? '' : 's'}`);
  return parts.join(', ') || 'no evidence';
}

/**
 * Older saved reports carry sentences with source counts made under the earlier rule (one per thread, page or
 * video). Shown as they were, they would contradict the counts made under the one rule. Each known wording is
 * restated: with the evidence ids behind it, as "X excerpts from Y independent sources"; without them, the old
 * number is called what it counted ("threads, pages or videos"), never "sources". New audits write the new
 * wording directly, so this only changes reports saved before 16 Dec 2026.
 */
export function restateCounts(text: string, report: Report | null, ids: readonly string[] = []): string {
  const evidence = report?.evidence ?? [];
  const audience = ids.filter((id) => AUDIENCE_KINDS.has(evidence.find((e) => e.id === id)?.kind as never));
  const tally = audience.length > 0 ? tallyText(sourceTally(audience, evidence)) : null;
  const tpv = (n: string) => `${n} thread${n === '1' ? '' : 's'}, page${n === '1' ? '' : 's'} or video${n === '1' ? '' : 's'}`;
  return text
    .replace(/\b(\d+) separate sources? reports? this in their own words\./g, (_m, n) => `Reported in ${tally ?? tpv(n)}, in their own words.`)
    .replace(/\b(\d+) customer or reviewer sources? of the (\d+) read( report it)?/g, (_m, n, _r, rep) =>
      tally ? `${rep ? 'Reported in ' : ''}${tally} (customers or reviewers)` : `${tpv(n)} by customers or reviewers${rep ? ' report it' : ''}`,
    )
    .replace(/\b(\d+) customer or reviewer sources?(?: \((\d+) excerpts in total\))?/g, (_m, n) => (tally ? `${tally} (customers or reviewers)` : `${tpv(n)} by customers or reviewers`))
    .replace(/\b(\d+) unique sources? \(threads, pages or videos\)/g, (_m, n) => tpv(n))
    .replace(/\b(\d+) (?:unique|separate) sources?\b/g, (_m, n) => tally ?? tpv(n));
}

/**
 * The headline findings a fix answers: the finding the fix states (format 12), or else the findings inferred from
 * the evidence it shares with them.
 */
export function answersOf(report: Report, fix: FixItem): HeadlineFinding[] {
  return fix.finding ? [fix.finding] : findingsOfFix(report, fix);
}

/** The headline findings with no evidence-backed fix in this audit. */
export function findingsWithoutFix(report: Report): HeadlineFinding[] {
  const covered = new Set(report.fixes.flatMap((f) => answersOf(report, f)));
  return HEADLINE_FINDINGS.filter((f) => !covered.has(f));
}

/** A headline finding in running text: "perception", but "AI visibility" keeps its capitals. */
export const findingWord = (f: string) => (f.startsWith('AI') ? f : lc(f));

export interface NoFixReason {
  findings: HeadlineFinding[];
  text: string;
  /** For AI visibility: the hypotheses from the visibility diagnosis, each with its evidence. */
  hypotheses?: { text: string; evidenceIds: string[] }[];
}

/**
 * Format 12 and later (strict check, Part 2): every headline finding without a fix gets a specific reason from this
 * audit. AI visibility gives the visibility diagnosis when there is one; the other findings say that no fix met the
 * audit's rules, with the audit's own note on the fixes. Older reports return null and keep the earlier line.
 */
export function noFixReasons(report: Report): NoFixReason[] | null {
  if (report.version < 12) return null;
  const uncovered = findingsWithoutFix(report);
  const out: NoFixReason[] = [];
  const diag = report.visibilityDiagnosis?.reasons ?? [];
  if (uncovered.includes('AI visibility') && diag.length > 0) {
    out.push({ findings: ['AI visibility'], text: 'No fix for AI visibility met this audit\'s rules. Why Gemini may not name it, as hypotheses to test:', hypotheses: diag.map((r) => ({ text: reasonText(report, r), evidenceIds: r.evidenceIds })) });
  }
  const rest = uncovered.filter((f) => !(f === 'AI visibility' && diag.length > 0));
  if (rest.length > 0) {
    const which = listWords(rest.map(findingWord));
    out.push({
      findings: rest,
      text: report.fixesNote ? `No fix for ${which}. ${report.fixesNote}` : `No fix for ${which} met this audit's rules: a fix must rest on at least two independent sources from this audit.`,
    });
  }
  return out;
}

export function listWords(xs: string[]): string {
  return xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`;
}

/* ---------------- format 12: question kinds, comparability, statements ---------------- */

export type QuestionKind = 'generic' | 'brand_specific';

/** The kind of each question, read from the answers (format 12). Empty for older reports. */
export function questionKinds(report: Report): Map<string, QuestionKind> {
  const out = new Map<string, QuestionKind>();
  for (const a of report.answers) if (a.kind) out.set(a.questionId, a.kind);
  return out;
}

export const KIND_LABEL: Record<QuestionKind, string> = { generic: 'Generic', brand_specific: 'Brand-specific' };

/** "Named in X of G generic and Y of S brand-specific questions", or null when no brand-specific question was counted. */
export function visibilitySplitOf(report: Report): { generic: { named: number; counted: number }; specific: { named: number; counted: number } } | null {
  const questions: CategoryQuestion[] = report.answers.filter((a) => a.kind).map((a) => ({ id: a.questionId, intent: a.intent, text: a.question, kind: a.kind }));
  const split = visibilitySplit(questions, report.visibility.detail.rows);
  if (!split || split.specific.counted === 0) return null;
  return split;
}

/**
 * The market line beside the visibility score: format 12 states the market the audit assumes; older reports keep the
 * earlier disclosure that no market was specified.
 */
export function marketLine(report: Report): string {
  const market = report.questionPlan?.market;
  return market ? `Market assumed: ${market}. Gemini is asked without a location, so it answers for its default market.` : MARKET_DISCLOSURE;
}

/** The counts behind a rival's line, in words: one wording, from rivalCounts, wherever they are shown. */
export function rivalCountText(c: RivalCounts): string {
  if (c.named === 0) return "not named in this audit's counted Gemini answers";
  const rec = c.recommended !== c.named ? ` (recommended in ${c.recommended})` : '';
  const specific = c.specific > 0 ? `, ${c.specific} of them brand-specific` : '';
  return `named in ${c.named} of ${c.counted} counted Gemini ${c.counted === 1 ? 'answer' : 'answers'}${rec}${specific}`;
}

/** A rival's counts read from the stored report, the same way the report was built. */
export function rivalCountsOf(report: Report, name: string): RivalCounts {
  const counted = new Set(report.visibility.detail.rows.filter((r) => r.state === 'counted').map((r) => r.questionId));
  const specific = new Set(report.answers.filter((a) => a.kind === 'brand_specific').map((a) => a.questionId));
  return rivalCounts(name, report.answers, counted, specific);
}

/** Counts stored inside a rival's reason by reports saved before format 13, which counted differently. */
const STORED_COUNTS = [
  /;\s*(?:not )?named in (?:\d+ of \d+ |this audit's )(?:counted )?Gemini answers?(?: \(recommended in \d+\))?(?:, \d+ of them brand-specific)?/g,
  /;\s*not named in this audit's (?:counted )?Gemini answers/g,
];

/**
 * A rival's reason as shown: why it was chosen, then its counts worked out from the stored answers, so they agree with
 * the table and the share of voice whatever format the report was saved in ("Named by Gemini in 2 of the brand-specific
 * answers (4 answers in all)" read 4 where the table read 5, Our Place audit, 26 Dec 2026). Without the report, the
 * stored line is shown with the count of one made singular.
 */
export function rivalReason(t: string | undefined, report?: Report, name?: string): string {
  const stored = (t ?? '').replace(/\(1 answers in all\)/g, '(1 answer in all)');
  if (!report || !name || !stored) return stored;
  let why = stored;
  for (const re of STORED_COUNTS) why = why.replace(re, '');
  why = why.replace(/Named by Gemini in \d+ of the brand-specific answers \(\d+ answers? in all\)/, 'Named by Gemini in the brand-specific answers').trim();
  const c = rivalCountsOf(report, name);
  // A rival chosen from the brand-specific answers but named only in answers left out of the count says so, instead of
  // "Named by Gemini ...; not named" (review, 26 Dec 2026).
  if (c.named === 0 && /^Named by Gemini/.test(why)) return `${why}; named only in answers this audit did not count`;
  return `${why}; ${rivalCountText(c)}`;
}

/**
 * Every place a rival's mentions are counted must agree (Adyasha Chakra, 26 Dec 2026). Returns one line per
 * disagreement, empty when they all agree: the table's "named in", the reason's counts and page 5's share of voice.
 */
export function rivalCountProblems(report: Report): string[] {
  const out: string[] = [];
  const sov = shareOfVoice(report).rows;
  for (const row of report.competitors.rows) {
    if (row.isAuditedBrand) continue;
    const c = rivalCountsOf(report, row.name);
    if (row.appearances !== c.named) out.push(`${row.name}: the table says named in ${row.appearances}, the answers say ${c.named}`);
    const share = sov.filter((r) => sameBrand(r.brand, row.name)).reduce((n, r) => n + r.mentions, 0);
    if (share !== c.recommended) out.push(`${row.name}: the share of voice says recommended in ${share}, the answers say ${c.recommended}`);
    if (row.reason) {
      const shown = rivalReason(row.reason, report, row.name);
      const nums = shown.match(/named in (\d+) of (\d+) counted/);
      if (c.named > 0 && (!nums || Number(nums[1]) !== c.named)) out.push(`${row.name}: the reason does not say named in ${c.named}`);
      if (/\(\d+ answers? in all\)|named in \d+ of \d+ Gemini answers/.test(shown)) out.push(`${row.name}: the reason still shows an older count`);
    }
  }
  return out;
}

/** A stored reason shown as a sentence: first letter capitalised, one full stop. */
export function sentenceCase(t: string): string {
  const x = t.trim().replace(/[.]+$/, '');
  return `${x.charAt(0).toUpperCase()}${x.slice(1)}.`;
}

/** The check a proposed question failed: the engine's reasons read on from "it" ("names the brand"). */
export function rejectedReason(t: string): string {
  const x = t.trim().replace(/[.]+$/, '');
  return /^[a-z]/.test(x) ? `not used, because it ${x}.` : `not used. ${x}.`;
}

export const NOT_COMPARABLE = "Visibility from different brands' audits is not comparable, because each brand gets its own brand-specific questions.";

/** The split as one sentence, shown beside the visibility score and never combined with it. */
export function splitSentence(report: Report): string | null {
  const s = visibilitySplitOf(report);
  if (!s) return null;
  return `Named in ${s.generic.named} of ${s.generic.counted} generic and ${s.specific.named} of ${s.specific.counted} brand-specific questions.`;
}

/**
 * A checked statement as a short phrase for page 3: the subject ("The brand", "It", the brand's name) and a leading
 * "is" or "was" are dropped. The statement itself is never shortened.
 */
export function statementPhrase(report: Report, claim: ClaimCheck): string {
  const esc = report.brand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let t = claim.text.trim().replace(/[.!]+$/, '');
  t = t.replace(new RegExp(`^(?:the brand|the company|it|${esc})(?:'s)?\\s+(?:also\\s+)?`, 'i'), '');
  t = t.replace(/^(?:is|was)\s+/i, '');
  return t.charAt(0).toLowerCase() + t.slice(1);
}

/** Page 3's proof line: which statements were checked, or the count with a pointer when the list is long. */
export function proofLine(report: Report): string {
  const claims = report.claims;
  if (claims.length === 0) return 'No statements checked.';
  const sup = claims.filter((c) => c.verdict === 'supported');
  const con = claims.filter((c) => c.verdict === 'contradicted');
  const unv = claims.length - sup.length - con.length;
  const tail = unv ? ` ${unv} could not be checked.` : '';
  // Each statement is named whole (never shortened, so its verdict cannot attach to a shorter claim). As many as fit
  // in about 220 characters are named; the rest are counted and pointed to the appendix.
  const named: string[] = [];
  let shown = 0;
  const parts = (xs: ClaimCheck[]) => {
    const out: string[] = [];
    for (const c of xs) {
      const p = statementPhrase(report, c);
      if (named.join('; ').length + p.length > 220 && shown > 0) break;
      out.push(p);
      named.push(p);
      shown++;
    }
    return out;
  };
  const supNamed = parts(sup);
  const conNamed = parts(con);
  const more = sup.length + con.length - shown;
  const supText = supNamed.length ? `: ${supNamed.join('; ')}` : '';
  const conText = con.length ? ` ${con.length} contradicted${conNamed.length ? `: ${conNamed.join('; ')}` : ''}.` : '';
  const moreText = more > 0 ? ` ${more} more ${more === 1 ? 'is' : 'are'} listed in the evidence appendix.` : '';
  return `${sup.length} of ${claims.length} checked statements supported${supText}.${conText}${tail}${moreText}`;
}

/* ---------------- how each score is calculated (lib/scoring) ---------------- */

export const HOW_CALCULATED = {
  visibility:
    'Credit per counted question for where Gemini places the brand (1st 1.00, 2nd 0.85, 3rd 0.70, 4th 0.55, 5th 0.45, lower 0.35, named only 0.20, absent or cautioned against 0), averaged, times 100.',
  perception:
    'Positive plus half of mixed, divided by all positive, mixed and negative opinions, times 100, with customers weighted 1 and creators, publications or unclear voices 0.5. Neutral is read, not counted.',
  contentGap:
    'Per buyer question: not found 1, touched on 0.5, answered 0. The total divided by the number of questions, times 100. Higher = worse.',
} as const;

/** A computed pattern, stated as a complete sentence from the measured values. */
export function patternStatement(report: Report, check: BetweenLinesCheck): string {
  const v = report.visibility.detail;
  const vis = scoreOf(report.visibility.metric);
  if (check.id === 'volume_vs_visibility' && vis !== null) {
    const customers = report.perception.detail.byVoice.customer;
    return `This audit found ${customers} customer opinions about ${report.brand}, yet Gemini named it in ${v.appearances} of ${v.counted} answers (visibility ${vis}).`;
  }
  return wholeSentences(check.observed ?? '', Infinity);
}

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

/**
 * A diagnosis reason as shown. The site-answers reason is restated from the same counts as pages 7 and 8, so a report
 * saved before those counts were aligned (18 Dec 2026) still shows one number for the same questions.
 */
export function reasonText(report: Report, r: { id: string; text: string }): string {
  if (r.id !== 'site_answers') return r.text;
  const d = discoverability(report);
  const n = d.answered + d.partial;
  const total = d.rows.length;
  return `The brand's own pages answer or touch on ${n} of ${total} questions a shopper may ask. One possible reason Gemini names the brand less often is that its site leaves the other ${total - n} unanswered.`;
}

/**
 * The sister brands to flag: the stored list, plus any brand of the same parent (KNOWN_GROUPS) that this report
 * names, as a rival, a brand not compared or in a Gemini answer. A rival row that is a sister brand is flagged too,
 * so a report saved before the known-group list (18 Dec 2026) still shows La Roche-Posay as L'Oréal's, not a rival.
 */
export function sisterBrandsShown(report: Report): string[] {
  const comp = report.competitors;
  const parent = comp.parentCompany ?? report.brandProfile?.parentCompany;
  const group = sisterBrandsOf(report.brand, parent, []);
  const named = new Set(
    [
      ...comp.rows.map((r) => r.name),
      ...(comp.notChosen ?? []).map((n) => n.name),
      ...report.answers.flatMap((a) => [...(a.recommendations ?? []).map((x) => x.brand), ...(a.alsoMentioned ?? []).map((x) => x.brand)]),
    ].map((n) => lc(n)),
  );
  const out = [...(comp.sisterBrands ?? [])];
  for (const g of group) if (named.has(lc(g)) && !out.some((o) => lc(o) === lc(g))) out.push(g);
  return out;
}

/** True when a compared rival is in fact a sister brand (same parent company). */
export function isSisterRival(report: Report, name: string): boolean {
  return sisterBrandsShown(report).some((s) => lc(s) === lc(name));
}

/**
 * The "best of" list check beside the visibility reasons, when no reason already states it. On most list pages it is
 * a strength and says so (Adyasha Chakra, 26 Dec 2026); otherwise the count is given plainly.
 */
export function listCheckLine(report: Report): string | null {
  const diag = report.visibilityDiagnosis;
  const check = diag?.listCheck;
  if (!diag || !check || diag.reasons.some((r) => r.id === 'best_of_lists')) return null;
  if (listIsStrength(check)) return `A strength: ${report.brand} appears in ${check.naming} of the ${check.pages} "best of" pages found for '${check.query}'.`;
  return `"Best of" list search (${check.query}): ${check.naming} of ${check.pages} list pages read name ${report.brand}.`;
}

/** The summary page's line for a strong voice gap, or null. */
export function voiceGapLine(report: Report): string | null {
  const g = voiceGap(report.perception.detail);
  if (!g) return null;
  return `Publications and customers disagree strongly: publications score ${report.brand} ${g.publication} and customers ${g.customer}, ${Math.abs(g.gap)} points apart.`;
}

/**
 * The shops Gemini sends a shopper to, shown apart from the brands (Brightland audit, 28 Dec 2026): "Where Gemini says
 * to buy, not counted as brands: Trader Joe's (2 answers), Harrods (1)." Null when it names none.
 */
export function whereToBuyLine(report: Report): string | null {
  // Counted answers only, like the share of voice beside it.
  const counted = new Set(report.visibility.detail.rows.filter((r) => r.state === 'counted').map((r) => r.answerId));
  const shops = whereToBuy(report.answers.filter((x) => counted.has(x.id)), report.brand);
  if (shops.length === 0) return null;
  return `Where Gemini says to buy, not counted as brands: ${shops.map((s, i) => `${s.name} (${s.answerIds.length}${i === 0 ? ` answer${s.answerIds.length === 1 ? '' : 's'}` : ''})`).join(', ')}.`;
}

/**
 * Reports saved before the source check (Brightland audit, 28 Dec 2026) may count a marketplace page or a page under the
 * brand's name on a review-farm site. Their stored score cannot be worked out again (the labels are not kept), so the
 * report says which counted sources a new audit sets aside. Null when there are none.
 */
export function setAsideSinceLine(report: Report): string | null {
  const counted = report.perception.detail.voiceIds ? new Set(Object.values(report.perception.detail.voiceIds).flat()) : null;
  const weak = report.evidence.filter(
    (e) => (counted ? counted.has(e.id) : e.kind === 'review' || e.kind === 'discussion') && (isMarketplaceDomain(e.domain) || isBrandNamedSubdomain(e.domain, report.brand)),
  );
  if (weak.length === 0) return null;
  const market = weak.some((e) => isMarketplaceDomain(e.domain));
  const farm = weak.some((e) => !isMarketplaceDomain(e.domain));
  const kinds = market && farm ? "a marketplace page, and pages under the brand's name on review-farm sites" : market ? 'marketplace pages' : "pages under the brand's name on review-farm sites";
  const one = weak.length === 1;
  return `${one ? 'One source' : `${weak.length} sources`} counted in the perception score ${one ? 'is not an independent review' : 'are not independent reviews'}, and a new audit sets ${one ? 'it' : 'them'} aside: ${weak.map((e) => e.domain).join(', ')} (${kinds}). This saved report's score still includes ${one ? 'it' : 'them'}.`;
}

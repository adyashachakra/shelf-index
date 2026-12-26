// Why Gemini may not name the brand: the AI visibility diagnosis (format 12, Part 2 of the Aesop report fix brief,
// approved by Adyasha Chakra on 17 Dec 2026). Worked out in code from evidence this audit already holds, so it costs
// no Gemini request. Pure functions, no network, no 'server-only', so every rule here is unit tested.
//
// Each reason is a hypothesis in plain words. It cites evidence ids from this audit and never states a cause as fact.
// A reason is only given when its evidence exists, and the whole diagnosis is left out when the brand is already named
// in most counted answers or nothing qualifies. The honest line for a short fix list lives here too, so it is tested
// without a whole audit.

import { visibilitySplit } from '../audit/brand-plan';
import { mentionsBrand } from '../evidence/brand-match';
import { evidenceClass } from '../evidence/relevance';
import type { CategoryQuestion, ChecklistItem, EvidenceItem, FixItem, Metric, PerceptionDetail, VisibilityDiagnosis, VisibilityRow } from '../types';
import { AUDIENCE_KINDS, independentSourceKey, sourceTally, tallyItems } from './sources';
import { voiceGap } from './voices';

/** Pages the "best of" list search must have read before the list check is used. */
export const MIN_LIST_PAGES = 3;
/**
 * Fewer independent customer or reviewer sources than this, and "few reviews" is offered as a possible reason.
 * PROPOSED threshold (Part 2, 17 Dec 2026): the same 8 independent sources that perception needs for high confidence
 * (lib/scoring/perception.ts), so "few" means "not enough for high confidence". Not tuned on real audits.
 */
export const FEW_INDEPENDENT_SOURCES = 8;
/** Visibility at or above this (the brand named in most counted answers): no diagnosis. */
export const DIAGNOSIS_VISIBILITY_LIMIT = 50;
/** At most this many audience items are cited for "few reviews" (one per source first). */
const MAX_AUDIENCE_IDS = 8;
/** At most this many site pages are cited for "site answers". */
const MAX_SITE_IDS = 6;

/** The plan aims for at least this many fixes, each on two or more independent sources; fewer are never padded. */
export const MIN_FIXES = 3;

/** The honest line shown when fewer than MIN_FIXES recommendations rest on two or more independent sources. */
export function fewFixesNote(count: number): string {
  if (count <= 0) return 'No recommendation rests on two or more independent sources in this audit, so none is shown.';
  return count === 1
    ? 'Only 1 recommendation rests on two or more independent sources in this audit, so only that one is shown. None is padded.'
    : `Only ${count} recommendations rest on two or more independent sources in this audit, so only those are shown. None is padded.`;
}

/** True when the list check is a possible reason: the brand is missing from most list pages found (fewer than half name it). */
export function listIsReason(check: { pages: number; naming: number }): boolean {
  return check.pages > 0 && check.naming * 2 < check.pages;
}

/** True when the list check is a strength: most list pages found (more than half) name the brand. */
export function listIsStrength(check: { pages: number; naming: number }): boolean {
  return check.pages > 0 && check.naming * 2 > check.pages;
}

/** True when a "best of" list page names the brand. */
export function listNamesBrand(item: { title: string; text: string }, brand: string): boolean {
  return mentionsBrand(`${item.title} ${item.text}`, brand);
}

export interface DiagnosisInput {
  brand: string;
  visibility: Metric;
  questions: CategoryQuestion[];
  rows: VisibilityRow[];
  /** The "best of" list search, when it ran. */
  lists?: { query: string; items: EvidenceItem[]; searched: boolean };
  contentGap: Metric;
  checklist: ChecklistItem[];
  /** The readable pages of the brand's own site (their ids are the site_page evidence ids). */
  sitePages: { id: string; url: string }[];
  /** The audience evidence (core.items). Competitor items are ignored. */
  items: EvidenceItem[];
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Audience items, one per independent source first, so the cited ids show the spread of sources. */
function spreadIds(items: EvidenceItem[], cap: number): string[] {
  const seen = new Set<string>();
  const first: string[] = [];
  const rest: string[] = [];
  for (const item of items) {
    const key = independentSourceKey(item);
    if (seen.has(key)) rest.push(item.id);
    else {
      seen.add(key);
      first.push(item.id);
    }
  }
  return [...first, ...rest].slice(0, cap);
}

export function visibilityDiagnosis(input: DiagnosisInput): VisibilityDiagnosis | null {
  const { brand } = input;
  // Every reason starts from "Gemini names the brand less often", so it needs a measured visibility below the limit.
  if (input.visibility.status !== 'scored' || input.visibility.score >= DIAGNOSIS_VISIBILITY_LIMIT) return null;
  const reasons: VisibilityDiagnosis['reasons'] = [];
  let listCheck: VisibilityDiagnosis['listCheck'];

  // 1. Third-party "best of" lists.
  const lists = input.lists;
  if (lists?.searched && lists.items.length >= MIN_LIST_PAGES) {
    const naming = lists.items.filter((item) => listNamesBrand(item, brand));
    listCheck = { query: lists.query, pages: lists.items.length, naming: naming.length };
    // A reason only when the brand is missing from most list pages. On most of them it is a strength, shown beside the
    // reasons (listCheckLine), never a reason: "appears in 6 of 8 ... so few mentions may be one reason" contradicted
    // its own count (Our Place audit, Adyasha Chakra, 26 Dec 2026).
    if (listIsReason(listCheck)) {
      reasons.push({
        id: 'best_of_lists',
        text: `${brand} appears in ${naming.length} of the ${lists.items.length} "best of" pages found for '${lists.query}'. AI models learn from public pages like these, so few mentions there may be one reason Gemini names the brand less often; this audit cannot show whether it drew on them.`,
        evidenceIds: lists.items.map((item) => item.id),
      });
    }
  }

  // 2. Questions a shopper may ask that the brand's own pages do not answer.
  if (input.contentGap.status === 'scored' && input.sitePages.length > 0) {
    // The same questions, counted the same way, as pages 7 and 8 (every checklist question, customer concerns
    // included), so page 10 cannot give a different count (Adyasha Chakra, 18 Dec 2026).
    const assessed = input.checklist.some((c) => c.source === 'site_question') ? input.checklist : [];
    const answered = assessed.filter((c) => ['clear', 'touched_on'].includes(evidenceClass(c)));
    if (assessed.length > 0 && answered.length < assessed.length) {
      const answeredUrls = new Set(answered.map((c) => c.url).filter((u): u is string => !!u));
      const cited = input.sitePages.filter((p) => answeredUrls.has(p.url));
      const ids = [...cited, ...input.sitePages.filter((p) => !answeredUrls.has(p.url))].slice(0, MAX_SITE_IDS).map((p) => p.id);
      reasons.push({
        id: 'site_answers',
        text: `The brand's own pages answer or touch on ${answered.length} of ${assessed.length} questions a shopper may ask. One possible reason Gemini names the brand less often is that its site leaves the other ${assessed.length - answered.length} unanswered.`,
        evidenceIds: ids,
      });
    }
  }

  // 3. Few independent reviews or discussions.
  const audience = input.items.filter((item) => AUDIENCE_KINDS.has(item.kind) && !item.competitor);
  if (audience.length > 0) {
    const sources = tallyItems(audience, input.items).sources;
    const threads = new Set(audience.filter((i) => i.kind === 'discussion').map((i) => (i.sourceUrl || i.url).replace(/[?#].*$/, ''))).size;
    if (sources < FEW_INDEPENDENT_SOURCES || threads === 0) {
      reasons.push({
        id: 'few_reviews',
        // "Little coverage" only when the sources really are few; many sources with no discussion thread say just
        // that (quality pass, 25 Dec 2026), so the reason never contradicts the source count on page 6.
        text:
          sources < FEW_INDEPENDENT_SOURCES
            ? `This audit found ${plural(sources, 'independent customer or reviewer source', 'independent customer or reviewer sources')} and ${plural(threads, 'customer discussion thread', 'customer discussion threads')} about ${brand}. With little independent coverage, Gemini may have less to go on when it decides which brands to name.`
            : `This audit found ${plural(sources, 'independent customer or reviewer source', 'independent customer or reviewer sources')} about ${brand} but no customer discussion threads. With little everyday shopper discussion to read, Gemini may have less to go on when it decides which brands to name.`,
        evidenceIds: spreadIds(audience, MAX_AUDIENCE_IDS),
      });
    }
  }

  // 4. Generic and brand-specific questions, side by side (never combined).
  if (input.visibility.status === 'scored') {
    const split = visibilitySplit(input.questions, input.rows);
    if (split && split.generic.counted > 0 && split.specific.counted > 0) {
      const { generic: g, specific: s } = split;
      const bothZero = g.named === 0 && s.named === 0;
      const specificHigher = s.named / s.counted > g.named / g.counted;
      if (bothZero || specificHigher) {
        const ids = input.rows.filter((r) => r.state === 'counted').map((r) => r.answerId);
        const tail = bothZero
          ? ' It did not name the brand even for the questions built around what it sells, so the other reasons may matter more than which questions were asked.'
          : ' Gemini may find it easier to bring the brand up when a question fits what it sells than for broad category questions.';
        reasons.push({
          id: 'question_fit',
          text: `Gemini named ${brand} in ${g.named} of ${g.counted} generic questions and ${s.named} of ${s.counted} brand-specific questions.${tail}`,
          evidenceIds: ids,
        });
      }
    }
  }

  const withEvidence = reasons.filter((r) => r.evidenceIds.length > 0);
  if (withEvidence.length === 0) return null;
  return { reasons: withEvidence, ...(listCheck ? { listCheck } : {}) };
}

/**
 * A fix for a strong gap between publications and customers (VOICE_GAP points or more, Adyasha Chakra, 26 Dec 2026),
 * written in code from the perception scores (no Gemini request). It cites the counted opinions of both voices and is
 * given only when they rest on two or more independent sources, with at least one opinion on each side. It asks the
 * brand to find out what lies behind the gap; it never states a cause.
 */
export function voiceGapFix(brand: string, detail: PerceptionDetail, items: EvidenceItem[]): Omit<FixItem, 'priority' | 'evidenceBase'> | null {
  const g = voiceGap(detail);
  if (!g || g.customerIds.length === 0 || g.publicationIds.length === 0) return null;
  const ids = [...new Set([...g.customerIds, ...g.publicationIds])];
  if (sourceTally(ids, items).sources < 2) return null;
  const customersLower = g.customer < g.publication;
  return {
    action: customersLower
      ? `Find out why customers rate ${brand} far lower than publications do, starting with the customer opinions cited here`
      : `Find out why publications rate ${brand} far lower than customers do, starting with the publication reviews cited here`,
    why: `In this audit publications score ${brand} ${g.publication} and customers ${g.customer}, ${Math.abs(g.gap)} points apart.`,
    effort: 'Low',
    expectedImpact: `If what ${customersLower ? 'customers' : 'publications'} object to is found and addressed, a later audit may show the two scores closer together. This audit cannot show that it will.`,
    evidenceIds: ids,
    finding: 'Perception',
    where: customersLower ? 'Customer reviews and comments, read alongside the publication reviews' : 'Publication reviews, read alongside customer reviews and comments',
    metric: 'The gap between the customer and publication scores',
    nextAuditCheck: `The next audit scores customers and publications again and compares the gap with this audit's ${Math.abs(g.gap)} points.`,
  };
}

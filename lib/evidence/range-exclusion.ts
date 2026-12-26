// When may a shopper question be left out of the visibility score as "outside the brand's range"?
//
// Only when the brand's OWN website says, in so many words, that it does not offer that kind of product. A page that
// describes what the brand does sell proves nothing about what it does not sell, and neither does a page that simply
// fails to mention something (that is absence of evidence). Every check below must pass; if any fails, the question
// is counted, and the report says that Gemini's "out of range" verdict was not used.
//
// The checks, in order:
//   1. the model marked the verdict as an explicit exclusion statement;
//   2. the cited page is one of the brand's retrieved pages, and its web address is on the identified brand domain
//      (or a subdomain of it);
//   3. the quote has at least four words and appears IN FULL on that page (no partial-window match);
//   4. the category term (the words naming the kind of product) appears in both the quote and the question;
//   5. the quote states in words that the brand does not offer it: "do not / does not / don't / doesn't / no longer
//      / never" + sell, offer, make, carry, stock, produce, provide or manufacture, with the category term within
//      eight words after; or the category term followed within eight words by "is / are not available, offered,
//      sold, stocked, carried or made". Past tense ("did not") is NOT accepted: it says nothing about today;
//   6. the quote has no hedge ("currently", "temporarily", "this season", "out of stock", "yet", ...): a product that
//      is unavailable for now is still the brand's kind of product;
//   7. the model's stated reason does not argue from absence ("the pages do not show", "no mention", ...).
//
// Statements of an exclusive range ("we make only cookware") are NOT accepted: whether a given product falls inside
// that range is a judgement this code cannot check.

import type { QuoteRef, RangeExclusionRejection, SitePage } from '../types';
import { domainOf } from './normalize';
import { normalizeForMatch, quoteAppearsExactly } from './quotes';

export const MIN_EXCLUSION_QUOTE_WORDS = 4;
const WINDOW = 8;

const NEGATIONS: string[][] = [['do', 'not'], ['does', 'not'], ["don't"], ["doesn't"], ['dont'], ['doesnt'], ['no', 'longer'], ['never']];
const OFFER_VERBS = new Set([
  'sell', 'sells', 'offer', 'offers', 'make', 'makes', 'carry', 'carries', 'stock', 'stocks',
  'produce', 'produces', 'provide', 'provides', 'manufacture', 'manufactures',
]);
const PASSIVE_COPULAS = new Set(['is', 'are']);
const PASSIVE_PARTICIPLES = new Set(['available', 'offered', 'sold', 'stocked', 'carried', 'made']);
const HEDGES = ['currently', 'at the moment', 'temporarily', 'this season', 'for now', 'out of stock', 'sold out', 'coming soon', 'yet'];
const ABSENCE_REASONS = [
  'does not show', "doesn't show", 'do not show', "don't show", 'not shown', 'no mention', 'not mentioned',
  'does not mention', "doesn't mention", 'do not mention', 'not found', 'no evidence', 'no information', 'not listed',
  'lists no', 'list no', 'no indication', 'provided text', 'pages do not', 'no such products',
];

export interface ExclusionCandidate {
  exclusionType: 'explicit_exclusion' | 'none';
  pageId: string;
  quote: string;
  categoryTerm: string;
  reason: string;
  questionText: string;
}

export type ExclusionCheck =
  | { ok: true; ref: QuoteRef; categoryTerm: string }
  | { ok: false; rejection: RangeExclusionRejection };

const words = (text: string): string[] => {
  const n = normalizeForMatch(text);
  return n === '' ? [] : n.split(' ');
};

/** Positions where the term's words start inside the given word list; a final "s" on either side is ignored. */
function termPositions(haystack: string[], term: string[]): number[] {
  const stem = (w: string) => w.replace(/s$/, '');
  const out: number[] = [];
  for (let i = 0; i + term.length <= haystack.length; i += 1) {
    if (term.every((w, j) => stem(haystack[i + j]) === stem(w))) out.push(i);
  }
  return out;
}

const containsPhrase = (haystack: string[], phrase: string): boolean => termPositions(haystack, words(phrase)).length > 0 && words(phrase).length > 0;

/** True when the quote says, in words, that the brand does not offer the category (see check 5 above). */
export function statesNotOffered(quote: string, categoryTerm: string): boolean {
  const q = words(quote);
  const term = words(categoryTerm);
  if (q.length === 0 || term.length === 0) return false;
  const starts = termPositions(q, term);
  if (starts.length === 0) return false;
  // Active form: negation + offer verb, then the term within WINDOW words.
  for (let i = 0; i < q.length; i += 1) {
    for (const negation of NEGATIONS) {
      if (!negation.every((w, j) => q[i + j] === w)) continue;
      const verbAt = i + negation.length;
      if (!OFFER_VERBS.has(q[verbAt] ?? '')) continue;
      if (starts.some((s) => s > verbAt && s <= verbAt + WINDOW)) return true;
    }
  }
  // Passive form: the term, then "is / are not <participle>" within WINDOW words after the term ends.
  for (const s of starts) {
    const end = s + term.length;
    for (let k = end; k < Math.min(q.length - 2, end + WINDOW); k += 1) {
      if (PASSIVE_COPULAS.has(q[k]) && q[k + 1] === 'not' && PASSIVE_PARTICIPLES.has(q[k + 2])) return true;
    }
  }
  return false;
}

export function isHedged(quote: string): boolean {
  const q = words(quote);
  return HEDGES.some((h) => containsPhrase(q, h));
}

export function arguesFromAbsence(reason: string): boolean {
  const r = ` ${normalizeForMatch(reason)} `;
  return ABSENCE_REASONS.some((phrase) => r.includes(` ${normalizeForMatch(phrase)} `));
}

/** Is the page's web address on the identified brand domain (or a subdomain of it)? */
export function onBrandDomain(url: string, domain: string): boolean {
  const host = domainOf(url);
  const bare = domain.toLowerCase().replace(/^www\./, '');
  return host !== '' && bare !== '' && (host === bare || host.endsWith(`.${bare}`));
}

/**
 * Apply every check, in order, and return the verified quote or the first reason it failed.
 * `pages` must be the brand's own retrieved site pages; `domain` the identified brand domain.
 */
export function checkExplicitExclusion(candidate: ExclusionCandidate, pages: ReadonlyMap<string, SitePage>, domain: string): ExclusionCheck {
  if (candidate.exclusionType !== 'explicit_exclusion') return { ok: false, rejection: 'not_explicit' };
  if (candidate.quote.trim() === '') return { ok: false, rejection: 'no_quote' };
  const page = pages.get(candidate.pageId);
  if (!page) return { ok: false, rejection: 'page_unknown' };
  if (!onBrandDomain(page.url, domain)) return { ok: false, rejection: 'page_off_domain' };
  if (words(candidate.quote).length < MIN_EXCLUSION_QUOTE_WORDS) return { ok: false, rejection: 'quote_too_short' };
  if (!quoteAppearsExactly(candidate.quote, page.text)) return { ok: false, rejection: 'quote_not_found' };
  const term = words(candidate.categoryTerm);
  if (term.length === 0 || termPositions(words(candidate.quote), term).length === 0) return { ok: false, rejection: 'term_not_in_quote' };
  if (termPositions(words(candidate.questionText), term).length === 0) return { ok: false, rejection: 'term_not_in_question' };
  if (!statesNotOffered(candidate.quote, candidate.categoryTerm)) return { ok: false, rejection: 'not_a_statement_of_absence' };
  if (isHedged(candidate.quote)) return { ok: false, rejection: 'hedged' };
  if (arguesFromAbsence(candidate.reason)) return { ok: false, rejection: 'absence_reason' };
  return { ok: true, ref: { pageId: page.id, url: page.url, quote: candidate.quote }, categoryTerm: candidate.categoryTerm };
}

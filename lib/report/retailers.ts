// Retailers are not brands (Adyasha Chakra, 28 Dec 2026, after the Brightland audit: Trader Joe's, Whole Foods,
// Harrods and Dean & DeLuca were counted as competitors and in share of voice). A shop Gemini sends a shopper to is
// shown apart, as "where Gemini says to buy", and is never a rival or a share of voice.
//
// Two rules, both read from this audit's own answers, so a saved report is read the same way when shown:
// 1. a name on the list of well-known shops (grocers, department stores, marketplaces, kitchen and beauty shops);
// 2. a sentence of the answer that calls the name a shop ("Whole Foods Market provides an accessible upscale grocery
//    experience"), but not one that says a brand is sold in shops ("Graza, available at most grocery stores").
// The list is PROPOSED by Claude: shops that mainly sell other brands. Shops that are also product brands (IKEA, West Elm,
// Williams Sonoma, Goop) are left off, so they can still be rivals; an answer that calls one a shop still counts.

import type { GeminiAnswer } from '../types';
import { verifiedRecommendations } from '../scoring/visibility';

const RETAILERS = [
  // Grocers and supermarkets.
  "trader joe's", 'trader joes', 'whole foods', 'whole foods market', 'dean & deluca', 'dean and deluca', 'costco', 'walmart', 'target',
  'kroger', 'safeway', 'wegmans', 'publix', 'aldi', 'lidl', 'tesco', "sainsbury's", 'sainsburys', 'waitrose', 'ocado', 'eataly', 'erewhon',
  'sprouts', 'sprouts farmers market', 'the fresh market', 'h-e-b', "zabar's", 'carrefour', 'mercadona', 'asda', 'morrisons',
  'loblaws', 'woolworths', 'coles', 'instacart', 'thrive market',
  // Department stores and online marketplaces.
  'harrods', 'selfridges', 'harvey nichols', 'john lewis', 'nordstrom', "macy's", 'macys', "bloomingdale's", 'bloomingdales',
  'saks fifth avenue', 'neiman marcus', 'el corte ingles', 'galeries lafayette', 'kadewe', 'david jones', 'myer', 'amazon', 'etsy',
  'ebay', 'net-a-porter', 'mytheresa', 'ssense', 'farfetch', 'zalando', 'asos', 'shopbop', 'marshalls', 'tj maxx', 'tjmaxx', 'wayfair',
  // Beauty and pharmacy shops.
  'sephora', 'ulta', 'ulta beauty', 'boots', 'superdrug', 'space nk', 'cult beauty', 'lookfantastic', 'dermstore', 'walgreens', 'cvs',
  // Kitchen and home shops that mainly sell other brands.
  'sur la table', 'bed bath & beyond', 'homegoods', 'home goods',
];
const LIST = new Set(RETAILERS.map((r) => r.toLowerCase()));

const norm = (s: string) => s.toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, ' ').trim();

/** True when the name is a well-known shop on the list. */
export function isListedRetailer(name: string): boolean {
  const n = norm(name);
  return LIST.has(n) || LIST.has(n.replace(/^the /, '')) || LIST.has(n.replace(/ (market|stores?|inc\.?|co\.?)$/, ''));
}

// "X is a grocery chain", "X offers a gourmet selection", "X provides an upscale grocery experience": the name is the
// subject and the clause calls it a shop. A clause that says it is sold somewhere ("available at grocery stores",
// "sold through retailers") does not.
const CALLED_SHOP = /^\s*(?:is|are|was|remains|offers|provides|has|runs|operates)\b[^,;]*\b(?:grocer(?:y|ies)?|supermarkets?|department stores?|retailers?|marketplaces?|(?:chain|shop|store)s? (?:of|with|that|for)|(?:kitchen|beauty|food|grocery|specialty|gourmet|online) (?:store|shop|retailer|chain)s?|gourmet selection|private[- ]label)\b/i;
const SOLD_AT = /\b(available|sold|stocked|found|find (it|them)|buy (it|them)|carried)\b/i;

/** Where the name stands as a whole word ("O" is not the "o" in "olive"); short names must match their case too. */
function nameAt(sentence: string, name: string): number {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}(?=[^\\p{L}\\p{N}]|$)`, name.length <= 3 ? 'u' : 'iu').exec(sentence);
  return m ? m.index + m[1].length : -1;
}

/** True when a sentence of the answer makes the name its subject and calls it a shop. */
export function calledShopIn(answer: GeminiAnswer, name: string): boolean {
  for (const s of (answer.answer ?? '').split(/(?<=[.!?])\s+/)) {
    const at = nameAt(s, name);
    if (at < 0) continue;
    // Only the clause the name opens: up to the next comma, semicolon or " and ".
    const clause = s.slice(at + name.length).split(/[,;]|\sand\s/)[0];
    if (SOLD_AT.test(clause)) continue;
    if (CALLED_SHOP.test(clause)) return true;
  }
  return false;
}

/** True when this audit's answers show the name is a shop: on the list, or called a shop by an answer. */
export function isRetailer(name: string, answers: GeminiAnswer[]): boolean {
  if (isListedRetailer(name)) return true;
  return answers.some((a) => a.status === 'answered' && calledShopIn(a, name));
}

/**
 * A name too short to tell which brand it means ("O", Brightland audit, 28 Dec 2026: Gemini wrote "Another fantastic
 * option is O"). It is never a rival, and never counted in share of voice.
 */
export function tooShortToIdentify(name: string): boolean {
  return name.replace(/[^\p{L}\p{N}]/gu, '').length < 2;
}

export interface WhereToBuy {
  name: string;
  /** Ids of the answers naming the shop (G1, G2 ...). */
  answerIds: string[];
}

/** The shops Gemini sends a shopper to in this audit, most named first. */
export function whereToBuy(answers: GeminiAnswer[], brand: string): WhereToBuy[] {
  const out = new Map<string, WhereToBuy>();
  const answered = answers.filter((a) => a.status === 'answered');
  for (const a of answered) {
    const names = [...verifiedRecommendations(a).map((r) => r.brand), ...(a.alsoMentioned ?? []).map((m) => m.brand)];
    for (const name of names) {
      if (norm(name) === norm(brand) || tooShortToIdentify(name) || !isRetailer(name, answered)) continue;
      const key = norm(name).replace(/^the /, '');
      const entry = out.get(key) ?? { name, answerIds: [] };
      if (!entry.answerIds.includes(a.id)) entry.answerIds.push(a.id);
      out.set(key, entry);
    }
  }
  return [...out.values()].sort((x, y) => y.answerIds.length - x.answerIds.length);
}

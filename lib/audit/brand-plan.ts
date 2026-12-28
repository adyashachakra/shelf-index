// The brand-specific plan for an audit (Part 2 of the Aesop report fix brief, approved by Adyasha Chakra on
// 17 Dec 2026). Pure functions, no network, so every rule here is tested with simulated profiles.
//
//  - Questions: 3 generic questions from the category bank, picked to fit the brand's price tier and range, plus the
//    5 brand-specific questions Gemini proposes in the brand profile answer (no extra request). Each proposed question
//    is checked in code: it must not name the brand (or a sister brand or rival), must fit the brand's tier and range,
//    must read like a shopper's question, and must not repeat another question. A question that fails is replaced by a
//    template built from the profile. Questions never name a brand.
//  - Competitors: chosen from the brand's real competitive set (the profile's direct rivals and the brands Gemini names
//    in the brand-specific answers), never from a tier more than one step away, with sister brands flagged.
//  - Sources, site questions and the "best of" list search are chosen from the profile and the category.

import { mentionsBrand } from '../evidence/brand-match';
import { placementOf, verifiedRecommendations } from '../scoring/visibility';
import { isListedRetailer, isRetailer, tooShortToIdentify } from '../report/retailers';
import type { BrandProfile, CategoryId, CategoryQuestion, GeminiAnswer, PriceTierName, QuestionMoment } from '../types';

export const GENERIC_QUESTIONS = 3;
export const BRAND_SPECIFIC_QUESTIONS = 5;
export const MAX_RIVALS = 5;
export const MIN_DIRECT_RIVALS = 2;
/** Rivals whose sentiment is searched (1 search credit each), as before Part 2. Others show visibility only. */
export const RIVALS_SEARCHED = 3;
/** The market the audit assumes. Gemini is asked without a location, so it answers for its default market. */
export const AUDIT_MARKET = 'US English';

// ---------- price tiers ----------

const TIER_STEP: Record<Exclude<PriceTierName, 'unknown'>, number> = { mass: 0, masstige: 1, premium: 2, luxury: 3 };

/** Reads both the format 12 tier names and the older profile values (budget, mid). */
export function tierOf(value: string | undefined): PriceTierName {
  const v = (value ?? '').toLowerCase().trim();
  if (v === 'mass' || v === 'budget') return 'mass';
  if (v === 'masstige' || v === 'mid') return 'masstige';
  if (v === 'premium') return 'premium';
  if (v === 'luxury') return 'luxury';
  return 'unknown';
}

/** How many steps apart two tiers are, or null when either is unknown. */
export function tierDistance(a: PriceTierName, b: PriceTierName): number | null {
  if (a === 'unknown' || b === 'unknown') return null;
  return Math.abs(TIER_STEP[a] - TIER_STEP[b]);
}

/** The words a shopper would use for the tier in a question. */
export function tierWord(tier: PriceTierName): string {
  return { mass: 'affordable', masstige: 'good-value', premium: 'high-end', luxury: 'luxury', unknown: 'good' }[tier];
}

const BUDGET_WORDS = /\b(cheap(er|est)?|affordable|budget|inexpensive|less expensive|drugstore|bargain|dupes?|save money|low[- ]cost|under \$?\d+)\b/i;
const LUXURY_WORDS = /\b(luxury|luxurious|high[- ]end|designer|splurge|prestige)\b/i;

/** Why a question does not fit the brand's tier, or null when it fits. */
export function tierConflict(text: string, tier: PriceTierName): string | null {
  if ((tier === 'premium' || tier === 'luxury') && BUDGET_WORDS.test(text)) return `asks about budget buys, outside the ${tier} tier`;
  if (tier === 'mass' && LUXURY_WORDS.test(text)) return 'asks about luxury buys, outside the mass tier';
  if (tier === 'masstige' && /\b(luxury|designer|prestige)\b/i.test(text)) return 'asks about luxury buys, outside the masstige tier';
  return null;
}

// ---------- range ----------

/**
 * Specific needs a question can ask about. A question that names one the profile never mentions is outside the
 * brand's range as Gemini describes it (an acne question for a hand-care brand). The lists are short on purpose:
 * a need missing from them only means the question is not checked for it.
 */
const NEEDS: Partial<Record<CategoryId, { term: RegExp; label: string }[]>> = {
  skincare: [
    { term: /\bacne|breakouts?|blemish/i, label: 'acne' },
    { term: /\banti[- ]?aging|anti[- ]?ageing|wrinkles?|fine lines/i, label: 'anti-aging' },
    { term: /\beczema|dermatitis/i, label: 'eczema' },
    { term: /\brosacea/i, label: 'rosacea' },
    { term: /\bdark spots?|hyperpigmentation|pigmentation/i, label: 'dark spots' },
    { term: /\bsunscreen|spf|sun protection/i, label: 'sun protection' },
    { term: /\bbab(y|ies)\b/i, label: 'baby care' },
    { term: /\bmen'?s\b/i, label: "men's care" },
  ],
  fashion: [
    { term: /\bswim(wear|suits?)?\b/i, label: 'swimwear' },
    { term: /\b(activewear|sportswear|gym wear|running (shoes|clothes|gear))\b/i, label: 'sportswear' },
    { term: /\bwedding|bridal/i, label: 'wedding wear' },
    { term: /\bkids?|children/i, label: "children's clothing" },
    { term: /\bplus[- ]size|inclusive sizing/i, label: 'inclusive sizing' },
    { term: /\bshoes|sneakers|trainers|boots\b/i, label: 'footwear' },
  ],
  cookware: [
    { term: /\bnon-?stick/i, label: 'nonstick pans' },
    { term: /\bcast iron/i, label: 'cast iron' },
    { term: /\bstainless/i, label: 'stainless steel' },
  ],
  homeware: [
    { term: /\bbedding|sheets|duvet/i, label: 'bedding' },
    { term: /\bdinnerware|glassware|tableware/i, label: 'tableware' },
    { term: /\bfurniture|sofa|chairs?\b/i, label: 'furniture' },
  ],
  beverages: [
    { term: /\benergy drinks?/i, label: 'energy drinks' },
    { term: /\bnon-?alcoholic|alcohol[- ]free/i, label: 'non-alcoholic drinks' },
    { term: /\bcoffee|tea\b/i, label: 'coffee or tea' },
  ],
};

/** Needs that clash with what a brand is known for, even if the profile mentions the word. */
const CLASHES: { term: RegExp; clash: RegExp; label: string }[] = [
  { term: /fragrance[- ]free|unscented/i, clash: /scent|fragrance|perfume|parfum/i, label: 'fragrance-free products, while the brand is known for its scents' },
];

function profileText(profile: BrandProfile): string {
  return [profile.description, ...profile.knownFor, ...profile.products, ...(profile.heroProducts ?? []), ...(profile.buyingSituations ?? [])].join(' ');
}

/**
 * Everything the profile says the brand sells or is judged on, for the range check: its products, what it is known for,
 * its strengths, its criticisms and the claims Gemini made about it. A criticism names what the brand sells too ("the
 * non-stick coating can wear down"): the Our Place audit of 26 Dec 2026 skipped "best nonstick pans" because only the
 * criticisms said non-stick (Adyasha Chakra, 26 Dec 2026).
 */
function rangeText(profile: BrandProfile): string {
  return [profileText(profile), ...(profile.strengths ?? []), ...(profile.criticisms ?? []), ...(profile.claims ?? []).map((c) => c.text)].join(' ');
}

/** Why a question is outside the brand's range as Gemini's profile describes it, or null when it fits. */
export function rangeConflict(text: string, profile: BrandProfile, category: CategoryId): string | null {
  const known = rangeText(profile);
  for (const need of NEEDS[category] ?? []) {
    if (need.term.test(text) && !need.term.test(known)) return `asks about ${need.label}, which Gemini's profile of the brand does not list`;
  }
  for (const c of CLASHES) {
    if (c.term.test(text) && c.clash.test([...profile.knownFor, ...(profile.heroProducts ?? [])].join(' ')) && !c.term.test(known)) return `asks about ${c.label}`;
  }
  return null;
}

// ---------- shopper language ----------

const QUESTION_START = /^(what|what's|which|where|who|how|is|are|can|should|do|does|any)\b/i;
const JARGON = /\b(consumers?|target (audience|market)|demographics?|brand positioning|value proposition|sku|market share|stakeholders?|leverage|synergy|omnichannel|d2c|dtc|usp|category)\b/i;
const MIN_WORDS = 4;
const MAX_WORDS = 15;

const wordsOf = (text: string) => text.trim().split(/\s+/).filter(Boolean);

/** Why a question does not read like a shopper's question, or null when it does. */
export function languageProblem(text: string): string | null {
  const t = text.trim();
  if (!t.endsWith('?')) return 'is not written as a question';
  const n = wordsOf(t).length;
  if (n < MIN_WORDS) return 'is too short to be a real shopper question';
  if (n > MAX_WORDS) return `is longer than ${MAX_WORDS} words, longer than shoppers usually type`;
  if (!QUESTION_START.test(t)) return 'does not start the way a shopper asks a question';
  if (JARGON.test(t)) return 'uses marketing language rather than shopper language';
  if (/https?:|www\.|["“”]/.test(t)) return 'contains a link or a quotation';
  return null;
}

// ---------- duplicates ----------

const STOP = new Set(['the', 'a', 'an', 'and', 'or', 'for', 'of', 'to', 'in', 'on', 'with', 'is', 'are', 'what', 'which', 'whats', 'best', 'good', 'brands', 'brand', 'do', 'you', 'i', 'my', 'it', 'that', 'worth', 'most', 'right', 'now']);

function contentWords(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/skincare/g, 'skin care')
      .replace(/[^a-z0-9\s-]/g, ' ')
      .split(/[\s-]+/)
      .filter((w) => w.length > 2 && !STOP.has(w))
      .map((w) => w.replace(/(es|s)$/, '')),
  );
}

/**
 * True when two questions ask much the same thing: most of the shorter one's content words are in the longer one, and
 * the two share most of their words overall. `ignore` holds words every question in the category contains (the
 * category noun, such as "skincare"): without it, "What are the best skincare brands right now?" (whose only content
 * words are "skin care") made every skincare question, a gift question for example, look like a repeat of it.
 */
export function sameQuestion(a: string, b: string, ignore = ''): boolean {
  const skip = contentWords(ignore);
  const x = new Set([...contentWords(a)].filter((w) => !skip.has(w)));
  const y = new Set([...contentWords(b)].filter((w) => !skip.has(w)));
  // Two questions that say nothing beyond the category noun ("the best skin care brands right now") are the same question.
  if (x.size === 0 && y.size === 0) return true;
  if (x.size === 0 || y.size === 0) return a.trim().toLowerCase() === b.trim().toLowerCase();
  const shared = [...x].filter((w) => y.has(w)).length;
  return shared / Math.min(x.size, y.size) >= 0.75 && shared / Math.max(x.size, y.size) >= 0.6;
}

// ---------- names that must not appear in a question ----------

export function namesInProfile(profile: BrandProfile): string[] {
  return [
    ...(profile.parentCompany ? [profile.parentCompany] : []),
    ...(profile.sisterBrands ?? []),
    ...(profile.directRivals ?? []).map((r) => r.name),
  ].filter((n) => n.trim().length > 1);
}

// ---------- the brand's own product names (trademarks) ----------
//
// Adyasha Chakra, 26 Dec 2026, after the Our Place audit: brand-specific questions must never use the brand's own
// product names or trademarks ("What are the best high-end always Pans?", "Are high-end perfect Pots worth the extra
// cost?"), and their capitalisation must be normal. A question that uses a product name all but names the brand.

/** Words that describe a kind of product or what it is made of, never a name. Matched as word starts, like CATEGORY_WORDS. */
const GENERIC_PRODUCT_WORDS = [
  'set', 'collection', 'kit', 'range', 'line', 'accessor', 'apparel', 'essential', 'gift', 'bundle', 'mini', 'travel', 'size',
  'cast', 'iron', 'stainless', 'steel', 'ceramic', 'carbon', 'copper', 'aluminium', 'aluminum', 'nonstick', 'non-stick', 'enamel',
  'titanium', 'glass', 'drinking', 'dinner', 'ovenware', 'bakeware', 'cookware', 'tableware', 'glassware', 'frying', 'sauce', 'saut',
  'stock', 'chef', 'utensil', 'spatula', 'board', 'cutting', 'storage', 'container', 'kettle', 'mug', 'cup', 'plate', 'bowl',
  'organic', 'natural', 'daily', 'everyday', 'gentle', 'hydrating', 'moisturising', 'moisturizing', 'cleansing', 'facial', 'night',
  'day', 'sheet', 'treatment', 'gel', 'foam', 'mist', 'scrub', 'essence', 'ampoule', 'perfume', 'eau', 'candle', 'diffuser',
  'tee', 'shirt', 'dress', 'jean', 'denim', 'sweater', 'jumper', 'coat', 'jacket', 'trouser', 'pant', 'sneaker', 'shoe', 'boot', 'bag',
  'wool', 'cotton', 'linen', 'cashmere', 'silk', 'leather', 'knit',
];
/** Everyday describing words, often written in title case in a product list ("Running Shoes", "Green Tea"). */
const DESCRIPTIVE_WORDS = [
  'running', 'walking', 'hiking', 'yoga', 'training', 'green', 'black', 'white', 'red', 'rose', 'blue', 'cold', 'hot', 'iced',
  'brew', 'grill', 'paring', 'bread', 'carving', 'vitamin', 'slim', 'fit', 'straight', 'wide', 'leg', 'baking', 'roasting',
  'sparkling', 'still', 'loose', 'leaf', 'herbal', 'whole', 'bean', 'ground', 'instant', 'tea', 'coffee', 'wine', 'oat', 'milk',
  'sun', 'eye', 'lip', 'hand', 'body', 'face', 'hair', 'nail', 'foot', 'kids', 'baby', 'men', 'women', 'unisex',
];
/** Words that are capitalised in normal English wherever they stand: a question may use them mid-sentence. */
const ALWAYS_CAPITALISED = [
  'i', "i'm", "i've", 'dutch', 'european', 'asian', 'greek', 'scandinavian', 'nordic', 'mediterranean', 'irish', 'thai',
  'vietnamese', 'turkish', 'moroccan', 'portuguese', 'african', 'caribbean', 'hawaiian', 'latin', 'christmas', 'easter', 'thanksgiving', 'diwali', 'hanukkah', 'eid', 'ramadan',
  'valentine', "valentine's", "mother's", "father's", 'mothers', 'fathers', 'day', 'new', 'year', "year's", 'black', 'friday', 'lunar',
  'january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december',
  'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
];
/**
 * Place names, capitalised wherever they stand (Brightland audit, 28 Dec 2026: "How do California cold-pressed olive
 * oils compare to European ones?" was refused for "California"). US states, Canadian provinces, continents and
 * regions and cities shoppers name for food, drink, fashion or design. Single words: "New York" is "New" and "York".
 */
const PLACE_WORDS = [
  'alabama', 'alaska', 'arizona', 'arkansas', 'california', 'colorado', 'connecticut', 'delaware', 'florida', 'georgia', 'hawaii',
  'idaho', 'illinois', 'indiana', 'iowa', 'kansas', 'kentucky', 'louisiana', 'maine', 'maryland', 'massachusetts', 'michigan',
  'minnesota', 'mississippi', 'missouri', 'montana', 'nebraska', 'nevada', 'hampshire', 'jersey', 'york', 'carolina', 'dakota',
  'ohio', 'oklahoma', 'oregon', 'pennsylvania', 'rhode', 'island', 'tennessee', 'texas', 'utah', 'vermont', 'virginia',
  'washington', 'wisconsin', 'wyoming', 'ontario', 'quebec', 'alberta', 'columbia', 'british', 'nova', 'scotia', 'manitoba',
  'europe', 'asia', 'africa', 'america', 'americas', 'oceania', 'antarctica', 'arctic', 'pacific', 'atlantic', 'southern',
  'northern', 'western', 'eastern', 'south', 'north', 'west', 'east', 'middle', 'napa', 'sonoma', 'tuscany', 'tuscan',
  'provence', 'sicily', 'sicilian', 'puglia', 'andalusia', 'catalonia', 'champagne', 'bordeaux', 'burgundy', 'normandy',
  'bavaria', 'kyoto', 'tokyo', 'osaka', 'okinawa', 'paris', 'london', 'milan', 'rome', 'florence', 'venice', 'naples',
  'barcelona', 'madrid', 'lisbon', 'berlin', 'copenhagen', 'stockholm', 'amsterdam', 'brooklyn', 'manhattan', 'chicago',
  'seattle', 'portland', 'austin', 'boston', 'miami', 'nashville', 'vegas', 'los', 'angeles', 'san', 'francisco', 'diego',
  'sydney', 'melbourne', 'seoul', 'jeju', 'kerala', 'darjeeling', 'assam', 'ceylon', 'kona', 'jamaica', 'jamaican', 'cuban',
  'colombian', 'ethiopian', 'kenyan', 'peruvian', 'chilean', 'argentinian', 'argentine', 'californian', 'texan', 'himalayan',
  'alpine', 'patagonian', 'kalamata', 'manuka', 'parmesan', 'dijon',
];
/** Place words that are also everyday words: never capitalised by shopperCase. */
const EVERYDAY_PLACE_WORDS = new Set(['jersey', 'island', 'south', 'north', 'west', 'east', 'middle', 'southern', 'northern', 'western', 'eastern', 'columbia', 'georgia', 'washington', 'los', 'san', 'nova', 'rhode', 'alpine', 'champagne', 'british', 'america', 'americas', 'pacific', 'atlantic', 'arctic', 'york', 'diego', 'francisco', 'angeles', 'vegas', 'dakota', 'carolina', 'hampshire', 'scotia', 'parmesan', 'dijon', 'kalamata', 'manuka']);
/** Small words that may stay lower case inside a product name in title case ("Bread and Butter Plates"). */
const NAME_JOINERS = new Set(['and', 'of', 'the', 'for', 'with', 'de', 'du', 'la', 'le', '&', '+']);

let properWords: Set<string> | null = null;
/** ALWAYS_CAPITALISED and the country words (built on first use: COUNTRY_WORDS is defined further down). */
function isProperWord(word: string): boolean {
  properWords ??= new Set([...ALWAYS_CAPITALISED, ...PLACE_WORDS, ...Object.values(COUNTRY_WORDS).flat()]);
  return properWords.has(word.toLowerCase());
}

const stem = (w: string) => w.toLowerCase().replace(/[^a-z'+&-]/g, '').replace(/(es|s)$/, '');

function isGenericWord(word: string, category: CategoryId): boolean {
  const w = word.toLowerCase().replace(/[^a-z-]/g, '');
  if (!w) return true;
  const starts = [...GENERIC_PRODUCT_WORDS, ...DESCRIPTIVE_WORDS, ...(CATEGORY_WORDS[category] ?? [])];
  // A plural, or a longer word on a stem of 4 letters or more ("cookware" on "cook"). A short stem matches only itself,
  // so a name such as "Kitson" or "Panache" is not read as "kit" or "pan".
  return starts.some((s) => w === s || w === `${s}s` || w === `${s}es` || (s.length >= 4 && w.startsWith(s))) || isProperWord(w);
}

/** A product name the profile shows as a name: its own words, with the generic words that follow it as its type. */
export interface ProductName {
  /** The name as the profile writes it ("Always Pan"). */
  display: string;
  /** Lower-case words of the name part, the last one without a plural ending, for matching ("always pan"). */
  words: string[];
  /** The kind of product in shopper words, or "" when the name says none ("pans" for "Always Pans"). */
  generic: string;
}

/**
 * The brand's own product names in Gemini's profile: an entry in its products or hero products written in title case
 * ("Always Pan", "Perfect Pots") with at least one word that is not a kind of product or a material, or a single word
 * the description capitalises mid-sentence. "Dutch Ovens" or "Cast Iron Skillets" are kinds of product, not names.
 */
export function productNamesOf(profile: BrandProfile | null, category: CategoryId): ProductName[] {
  if (!profile) return [];
  const out: ProductName[] = [];
  const description = ` ${profile.description ?? ''} ${(profile.claims ?? []).map((c) => c.text).join(' ')} ${[...(profile.strengths ?? []), ...(profile.criticisms ?? []), ...(profile.knownFor ?? [])].join('. ')}`;
  const entries = [...(profile.heroProducts ?? []), ...(profile.products ?? [])].map((e) => e.trim().replace(/\s+/g, ' '));
  // Title case marks a name only when the profile writes other products in sentence case ("Always Pan" beside
  // "Drinking glasses"). A profile that writes every product in title case says nothing by its case, so then an entry
  // is a name only when the description or claims also capitalise it mid-sentence.
  const multi = entries.filter((e) => e.includes(' '));
  const caseTells = multi.some((e) => e.split(' ').slice(1).some((w) => /^[a-z]/.test(w) && !NAME_JOINERS.has(w)));
  const capitalisedInText = (entry: string) => new RegExp(`[a-z,] ${entry.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/(e?s)$/, '')}`).test(description);
  for (const raw of entries) {
    const entry = raw.trim().replace(/\s+/g, ' ');
    const words = entry.split(' ');
    const titled = words.every((w, i) => /^[A-Z0-9]/.test(w) || (i > 0 && NAME_JOINERS.has(w.toLowerCase())));
    // An abbreviation ("Vitamin C", "SPF") is not a name either.
    const ownWord = (w: string) => !NAME_JOINERS.has(w.toLowerCase()) && !isGenericWord(w, category) && !/^[A-Z0-9]{1,5}$/.test(w);
    const own = words.filter(ownWord);
    let isName = false;
    if (words.length >= 2) isName = titled && own.length > 0 && (caseTells || capitalisedInText(entry));
    else if (own.length === 1) isName = capitalisedInText(entry);
    if (!isName) continue;
    // The name is every word up to the last non-generic word; what follows is the kind of product ("Always" + "Pans").
    const lastOwn = words.map(ownWord).lastIndexOf(true);
    const nameWords = words.slice(0, lastOwn + 1);
    const tail = words.slice(lastOwn + 1);
    // "Always Pan": the whole entry is the name, and its last word is also the kind of product.
    const matchWords = (tail.length > 0 ? [...nameWords, ...tail] : nameWords).map((w) => w.toLowerCase());
    matchWords[matchWords.length - 1] = stem(matchWords[matchWords.length - 1]);
    const key = matchWords.join(' ');
    if (out.some((n) => n.words.join(' ') === key)) continue;
    out.push({ display: entry, words: matchWords, generic: shopperCase(tail.join(' ')) });
  }
  return out;
}

/** The product name a question uses, or null. Plural or singular, any capitalisation ("always pans" for "Always Pan"). */
export function productNameIn(text: string, names: ProductName[]): ProductName | null {
  const t = ` ${text.toLowerCase().replace(/[^a-z0-9'&+\s-]/g, ' ')} `;
  for (const n of names) {
    const esc = n.words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    esc[esc.length - 1] = `${esc[esc.length - 1]}(?:e?s)?`;
    if (new RegExp(`\\s${esc.join('\\s+')}\\s`).test(t)) return n;
  }
  return null;
}

/**
 * A product as a shopper writes it in a question: lower case, except words that are always capitalised ("Dutch ovens")
 * and short abbreviations ("SPF"). "Always Pans" never reaches here: a product name is replaced by its kind first.
 */
export function shopperCase(text: string): string {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => {
      if (/^[A-Z]{2,5}s?$/.test(w)) return w; // SPF, UV
      const lower = w.toLowerCase();
      // Only nationality words keep their capital ("Dutch ovens", "Japanese knives"); "may" or "day" stay lower case.
      const national = ['dutch', 'european', 'asian'].includes(lower) || Object.values(COUNTRY_WORDS).some((ws) => ws.includes(lower));
      if (national && lower !== 'uk') return w.charAt(0).toUpperCase() + lower.slice(1);
      // A place keeps its capital when the profile wrote it so ("California-grown"), unless the word is also an everyday
      // one ("jersey", "south", "champagne").
      return lower
        .split('-')
        .map((part, i) => {
          const original = w.split('-')[i] ?? '';
          return /^[A-Z]/.test(original) && PLACE_WORDS.includes(part) && !EVERYDAY_PLACE_WORDS.has(part) ? part.charAt(0).toUpperCase() + part.slice(1) : part;
        })
        .join('-');
    })
    .join(' ');
}

/** Quality words left off a product to name its kind ("Extra virgin olive oil" is "olive oil"). */
const QUALITY_WORDS = new Set([
  'extra', 'virgin', 'artisan', 'artisanal', 'premium', 'luxury', 'raw', 'organic', 'natural', 'handmade', 'handcrafted', 'craft',
  'gourmet', 'high-end', 'cold-pressed', 'small-batch', 'fine', 'pure', 'signature', 'classic', 'original', 'best-selling', 'award-winning',
]);

/**
 * The kind of product the brand sells, in shopper words ("olive oil"), from its first hero product, else its products:
 * product names become their kind and quality words are left off. Null when the profile names no product.
 */
export function productTypeOf(profile: BrandProfile | null, category: CategoryId): string | null {
  if (!profile) return null;
  const names = productNamesOf(profile, category);
  const kindOf = (entry: string): string | null => {
    const shopper = shopperProduct(entry, names);
    if (!shopper) return null;
    const words = shopper.split(' ');
    while (words.length > 1 && QUALITY_WORDS.has(words[0].toLowerCase())) words.shift();
    const kind = words.join(' ').replace(/\b(sets?|gift sets?|kits?|collections?|bundles?|boxes)$/i, '').trim();
    return kind && !QUALITY_WORDS.has(kind.toLowerCase()) ? kind : null;
  };
  const kinds = [...(profile.heroProducts ?? []), ...(profile.products ?? [])].map(kindOf).filter((k): k is string => !!k);
  const first = kinds[0];
  if (!first) return null;
  // A wider kind the brand also lists, that the first ends with, is its category: "honey" for "wildflower honey".
  const wider = kinds.filter((k) => k !== first && first.endsWith(` ${k}`)).sort((x, y) => x.length - y.length)[0];
  return wider ?? first;
}

/**
 * The brand's own product categories: the last word of each product entry ("oil" in "Extra virgin olive oil", "honey"
 * in "Raw honey"). What a brand sells is never a signature trait, so a question may always use it (Brightland audit,
 * 28 Dec 2026: every olive oil question was refused as using "the brand's signature ingredient").
 */
export function productCategoryWords(profile: BrandProfile): Set<string> {
  return new Set(
    [...(profile.heroProducts ?? []), ...(profile.products ?? [])]
      .map((e) => e.trim().toLowerCase().split(/[^a-z-]+/).filter(Boolean))
      .filter((ws) => ws.length > 0)
      .map((ws) => ws[ws.length - 1].replace(/(es|s)$/, '')),
  );
}

/**
 * A broad category ("Food & Beverage", "Consumer Electronics", "Health & Wellness", a typed-in one) is too wide to ask
 * about whole, so questions use the brand's product type. Services (restaurants, hospitality, travel) are left as they
 * are: their "products" are dishes, rooms or trips, not a kind of product shoppers compare brands on.
 */
export function isBroadCategory(category: CategoryId, label = ''): boolean {
  return category === 'other' && !/restaurant|hospitality|hotel|travel|leisure/i.test(label);
}

/** The words searches and questions use for what the brand sells: its product type in a broad category, else the category's. */
export function shopperNoun(category: CategoryId, categoryNoun: string, profile: BrandProfile | null): string {
  if (!isBroadCategory(category, categoryNoun)) return categoryNoun;
  return productTypeOf(profile, category) ?? categoryNoun;
}

/** A product from the profile in shopper words: a product name becomes its kind ("pans"), or null when it says none. */
export function shopperProduct(entry: string, names: ProductName[]): string | null {
  const name = productNameIn(entry, names);
  if (name) return name.generic || null;
  const out = shopperCase(entry);
  return out || null;
}

/**
 * Why a question's capitalisation is not normal, or null. After the first word, only words that are always capitalised
 * (countries, holidays, months, "I") and short abbreviations may start with a capital: anything else is a name, often a
 * product name or trademark ("always Pans"), and a shopper question names no brand or product.
 */
export function caseProblem(text: string): string | null {
  const words = text.trim().split(/\s+/).slice(1);
  for (const raw of words) {
    const w = raw.replace(/^[^A-Za-z]+|[^A-Za-z']+$/g, '');
    if (!w || !/^[A-Z]/.test(w)) continue;
    if (/^[A-Z]{1,5}s?$/.test(w)) continue; // SPF, UV, vitamin C
    // A capital letter or abbreviation joined by a hyphen is a kind of product: T-shirts, A-line, USB-C.
    if (w.includes('-') && w.split('-').some((part) => /^[A-Z]{1,5}s?$/.test(part))) continue;
    if (isProperWord(w)) continue;
    return `capitalises "${w}" mid-question, which reads as a name or trademark`;
  }
  return null;
}

// ---------- the question plan ----------

export interface QuestionContext {
  brand: string;
  categoryId: CategoryId;
  categoryNoun: string;
  categoryPlural: string;
  profile: BrandProfile | null;
}

export interface QuestionPlan {
  questions: CategoryQuestion[];
  /** Bank questions that were not asked, each with its reason. */
  notAsked: { text: string; reason: string }[];
  /** Questions Gemini proposed that failed a check, each with the check it failed. */
  rejected: { text: string; reason: string }[];
  /** Set when fewer than 5 brand-specific questions passed every check, even with templates. */
  shortfall?: string;
}

/** Why a candidate question cannot be asked, or null when it passes every check. */
/**
 * Words that place a question inside a category (Adyasha Chakra, 18 Dec 2026: brand-specific questions stay inside
 * the brand's own categories; "a luxury housewarming gift for design lovers" drifted into home decor for a skincare
 * brand). A question passes when it uses one of these, or a word from the profile's products. Matched as word starts.
 */
export const CATEGORY_WORDS: Partial<Record<CategoryId, string[]>> = {
  skincare: ['skin', 'cleans', 'moisturi', 'serum', 'cream', 'lotion', 'balm', 'wash', 'soap', 'hand', 'body', 'face', 'facial', 'hair', 'shampoo', 'conditioner', 'fragrance', 'perfume', 'parfum', 'scent', 'cologne', 'sunscreen', 'spf', 'toner', 'mask', 'oil', 'exfoli', 'acne', 'wrinkle', 'beauty', 'grooming', 'shav', 'lip', 'eye', 'deodorant', 'routine'],
  fashion: ['wear', 'cloth', 'outfit', 'dress', 'coat', 'jacket', 'shirt', 'knit', 'sweater', 'jumper', 'wardrobe', 'basics', 'jeans', 'trouser', 'pants', 'shoe', 'boot', 'bag', 'fashion', 'style', 'suit', 'tee', 't-shirt', 'denim', 'linen', 'wool', 'cashmere', 'skirt', 'blazer', 'workwear'],
  homeware: ['home', 'decor', 'furniture', 'kitchen', 'bedding', 'sheet', 'towel', 'lamp', 'vase', 'rug', 'cushion', 'candle', 'table', 'chair', 'sofa', 'interior', 'room', 'bed', 'bath'],
  cookware: ['pan', 'pot', 'cookware', 'skillet', 'knife', 'knives', 'oven', 'kitchen', 'cook', 'bak', 'wok', 'dutch'],
  beverages: ['drink', 'coffee', 'tea', 'juice', 'soda', 'water', 'beer', 'wine', 'spirit', 'beverage', 'sparkling', 'cola', 'kombucha', 'smoothie'],
};

/** Null when the question is inside the brand's categories (or the category has no word list), else the reason. */
export function categoryDrift(text: string, ctx: QuestionContext): string | null {
  const words = CATEGORY_WORDS[ctx.categoryId];
  if (!words) return null;
  const p = ctx.profile;
  const fromProfile = [...(p?.heroProducts ?? []), ...(p?.products ?? [])]
    .flatMap((x) => x.toLowerCase().split(/[^a-z]+/))
    .filter((w) => w.length >= 4)
    .map((w) => w.replace(/(es|s)$/, ''));
  const t = ` ${text.toLowerCase()}`;
  const inside = [...words, ...ctx.categoryNoun.toLowerCase().split(/\s+/), ...fromProfile].some((w) => w && new RegExp(`[^a-z]${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(t));
  return inside ? null : "drifts outside the brand's own categories";
}


/**
 * Leading questions (Adyasha Chakra, 25 Dec 2026, after the Aesop acceptance audit): a brand-specific question that
 * describes the brand too closely all but names it. A question may use at most one of the brand's traits (what the
 * profile says it is known for, or its strengths), and never the brand's home country, its packaging or its signature
 * ingredient.
 */
const COUNTRY_WORDS: Record<string, string[]> = {
  australia: ['australia', 'australian', 'aussie'], 'new zealand': ['new zealand', 'kiwi'], 'united states': ['america', 'american', 'usa', 'us-made'],
  'united kingdom': ['britain', 'british', 'uk', 'english', 'scottish'], france: ['france', 'french', 'parisian'], italy: ['italy', 'italian'],
  japan: ['japan', 'japanese', 'j-beauty'], korea: ['korea', 'korean', 'k-beauty'], sweden: ['sweden', 'swedish'], denmark: ['denmark', 'danish'],
  germany: ['germany', 'german'], spain: ['spain', 'spanish'], switzerland: ['switzerland', 'swiss'], canada: ['canada', 'canadian'],
  india: ['india', 'indian', 'ayurvedic'], china: ['china', 'chinese', 'c-beauty'], iceland: ['iceland', 'icelandic'], norway: ['norway', 'norwegian'],
  netherlands: ['netherlands', 'dutch'], belgium: ['belgium', 'belgian'], israel: ['israel', 'israeli'], brazil: ['brazil', 'brazilian'], mexico: ['mexico', 'mexican'],
};
const PACKAGING = /\b(packag\w*|bottle[sd]?|amber|glass (jar|bottle|vessel)s?|jars?|refill\w*|vessels?|tins?|apothecary)\b/;
const INGREDIENT_HINTS = /\b(botanical\w*|plant[- ]based|seed|extract|oil|oils|ingredient\w*|oat|ceramide\w*|retinol|niacinamide|vitamin|acid|peptide\w*|collagen|snail|ginseng|rose|lavender|parsley|tea tree|clay|charcoal|honey|aloe|shea|squalane|cica|centella|mushroom|probiotic\w*|marine|algae|kelp)\b/g;
const TRAIT_STOP = new Set(['brand', 'brands', 'products', 'product', 'quality', 'high', 'luxury', 'premium', 'range', 'known', 'their', 'with', 'from', 'that', 'this', 'care', 'skincare', 'skin', 'body', 'hand', 'hair', 'face', 'good', 'best', 'great', 'effective', 'experience', 'experiences', 'formulations', 'formulas', 'formula', 'distinctive']);

function countryWordsOf(profile: BrandProfile): string[] {
  const text = `${profile.homeMarket ?? ''} ${profile.description}`.toLowerCase();
  const out: string[] = [];
  for (const [country, words] of Object.entries(COUNTRY_WORDS)) {
    const home = (profile.homeMarket ?? '').toLowerCase();
    if (home.includes(country) || words.some((w) => new RegExp(`\\b${w}\\b`).test(text))) out.push(...words);
  }
  return out;
}

function traitWords(t: string): string[] {
  return t.toLowerCase().split(/[^a-z-]+/).filter((w) => w.length >= 5 && !TRAIT_STOP.has(w)).map((w) => w.replace(/(es|s)$/, ''));
}

/** Null when the question does not lead to the brand, else the check it failed. */
export function leadingProblem(text: string, profile: BrandProfile | null): string | null {
  if (!profile) return null;
  const t = ` ${text.toLowerCase()} `;
  const country = countryWordsOf(profile).find((w) => new RegExp(`[^a-z]${w}[^a-z]`).test(t));
  if (country) return "uses the brand's home country";
  const profileText = [profile.description, ...profile.knownFor, ...profile.strengths].join(' ').toLowerCase();
  if (PACKAGING.test(t) && PACKAGING.test(profileText)) return "uses the brand's packaging";
  // An ingredient that is what the brand sells ("olive oil" for an olive oil brand) is its category, not a signature.
  const sells = productCategoryWords(profile);
  const ingredients = new Set((profileText.match(INGREDIENT_HINTS) ?? []).filter((w) => !sells.has(w.replace(/(es|s)$/, ''))));
  const usedIngredient = [...(t.match(INGREDIENT_HINTS) ?? [])].find((w) => ingredients.has(w));
  if (usedIngredient) return "uses the brand's signature ingredient";
  // A product is what the question is about, not a trait: product words ("cleanser" in "Oat cleanser") are left out.
  const productWords = new Set([...(profile.heroProducts ?? []), ...profile.products].flatMap(traitWords));
  const traits = [...profile.knownFor, ...profile.strengths].map((x) => traitWords(x).filter((w) => !productWords.has(w))).filter((ws) => ws.length > 0);
  const used = traits.filter((ws) => ws.some((w) => new RegExp(`[^a-z]${w.replace(/-/g, '\\-')}`).test(t)));
  // Two traits that share their words (a strength restating what it is known for) count once.
  const distinct = new Set(used.map((ws) => ws.filter((w) => new RegExp(`[^a-z]${w.replace(/-/g, '\\-')}`).test(t)).sort().join(' ')));
  if (distinct.size > 1) return "uses more than one of the brand's traits";
  return null;
}

export function questionProblem(text: string, ctx: QuestionContext, tier: PriceTierName, accepted: string[]): string | null {
  if (mentionsBrand(text, ctx.brand)) return 'names the brand';
  const other = ctx.profile ? namesInProfile(ctx.profile).find((n) => mentionsBrand(text, n)) : undefined;
  if (other) return `names ${other}`;
  // The brand's own product names and trademarks are as leading as its name (Our Place audit, 26 Dec 2026).
  const product = productNameIn(text, productNamesOf(ctx.profile, ctx.categoryId));
  if (product) return `uses the brand's product name (${product.display})`;
  const language = languageProblem(text);
  if (language) return language;
  const capitals = caseProblem(text);
  if (capitals) return capitals;
  const tierIssue = tierConflict(text, tier);
  if (tierIssue) return tierIssue;
  const range = ctx.profile ? rangeConflict(text, ctx.profile, ctx.categoryId) : null;
  if (range) return range;
  const drift = categoryDrift(text, ctx);
  if (drift) return drift;
  const leading = leadingProblem(text, ctx.profile);
  if (leading) return leading;
  if (accepted.some((a) => sameQuestion(a, text, ctx.categoryNoun))) return 'repeats another question';
  return null;
}

/** Templates, used only for a slot whose proposed question failed a check. Built from the profile, in moment order. */
export function templateCandidates(ctx: QuestionContext, tier: PriceTierName): { text: string; moment: QuestionMoment; reason: string }[] {
  const p = ctx.profile;
  // Products in shopper words: a product name becomes its kind ("Always Pans" -> "pans"), in normal capitalisation,
  // and the same kind is used once ("pans" and "pan" are one).
  const names = productNamesOf(p, ctx.categoryId);
  const hero: string[] = [];
  for (const entry of [...(p?.heroProducts ?? []), ...(p?.products ?? [])]) {
    const product = shopperProduct(entry, names);
    if (product && !hero.some((h) => stem(h) === stem(product) || h.split(' ').map(stem).join(' ') === product.split(' ').map(stem).join(' '))) hero.push(product);
  }
  const known = (p?.knownFor ?? []).map((k) => shopperCase(k)).filter((k) => k && !productNameIn(k, names));
  const word = tierWord(tier);
  // A broad category asks about the brand's product type (the context's noun is that type), so gifting fits too.
  const giftable = !['agencies', 'other'].includes(ctx.categoryId) || (isBroadCategory(ctx.categoryId, ctx.categoryNoun) && /\bbrands$/.test(ctx.categoryPlural) && !/food and beverage/.test(ctx.categoryNoun));
  const isAre = (x: string) => (/s$/i.test(x) ? 'are' : 'is');
  const out: { text: string; moment: QuestionMoment; reason: string }[] = [];
  // A product name that is not plural ("knitwear") takes "is": "What is the best high-end knitwear?"
  if (hero[0]) out.push({ text: `What ${/s$/i.test(hero[0]) ? 'are' : 'is'} the best ${word} ${hero[0]}?`, moment: 'discovery', reason: `Hero product: ${hero[0]}` });
  if (known[0]) out.push({ text: `Which ${known[0]} brands are worth trying?`, moment: 'discovery', reason: `What it is known for: ${known[0]}` });
  if (hero[1]) {
    out.push(
      tier === 'mass' || tier === 'masstige'
        ? { text: `Are cheaper ${hero[1]} as good as expensive ones?`, moment: 'comparison', reason: `Hero product, compared on price: ${hero[1]}` }
        : { text: `${/s$/i.test(hero[1]) ? 'Are high-end' : 'Is high-end'} ${hero[1]} worth the extra cost?`, moment: 'comparison', reason: `Hero product, compared on price: ${hero[1]}` },
    );
  }
  if (giftable) out.push({ text: `What's a good ${word} ${ctx.categoryNoun} gift?`, moment: 'ready_to_buy', reason: 'Gifting' });
  if (hero[2]) out.push({ text: `Which ${hero[2]} ${isAre(hero[2])} worth the money?`, moment: 'ready_to_buy', reason: `Hero product: ${hero[2]}` });
  out.push({ text: `Which ${ctx.categoryPlural} are worth the money?`, moment: 'ready_to_buy', reason: 'Ready to buy' });
  out.push({ text: `Where can I find good ${word} ${ctx.categoryNoun}?`, moment: 'discovery', reason: 'Discovery' });
  // More to fall back on, so a failed check leaves no slot empty (Brightland audit, 28 Dec 2026: 3 brand-specific
  // questions were asked instead of 5, because every template but three failed a check).
  for (const h of hero.slice(3)) out.push({ text: `What ${isAre(h)} the best ${word} ${h}?`, moment: 'discovery', reason: `Hero product: ${h}` });
  const noun = hero[0] ?? ctx.categoryNoun;
  out.push({ text: `What should I look for when buying ${noun}?`, moment: 'comparison', reason: `Choosing: ${noun}` });
  out.push({ text: `Which ${ctx.categoryPlural} do experts recommend?`, moment: 'comparison', reason: 'Expert trust' });
  out.push({ text: `Which ${ctx.categoryPlural} have the best reviews?`, moment: 'ready_to_buy', reason: 'Reviews before buying' });
  out.push({ text: `How do I choose the right ${noun}?`, moment: 'discovery', reason: `Choosing: ${noun}` });
  return out;
}

const MOMENT_WORDS: Record<QuestionMoment, string> = { discovery: 'discovery', comparison: 'comparison', ready_to_buy: 'ready to buy' };

/**
 * Picks the 3 generic questions from the category's bank: the broad one, the one that fits the tier, and the one that
 * fits the profile best. A bank question outside the tier or range is never asked. With no usable profile, the whole
 * bank is asked (the pre-Part 2 behaviour) and every question is generic.
 */
export function pickGeneric(bank: CategoryQuestion[], ctx: QuestionContext, tier: PriceTierName): { chosen: CategoryQuestion[]; notAsked: { text: string; reason: string }[] } {
  const profile = ctx.profile;
  const notAsked: { text: string; reason: string }[] = [];
  const blocked = new Map<string, string>();
  for (const q of bank) {
    const issue = tierConflict(q.text, tier) ?? (profile ? rangeConflict(q.text, profile, ctx.categoryId) : null);
    if (issue) blocked.set(q.id, issue);
  }
  const usable = bank.filter((q) => !blocked.has(q.id));
  const chosen: CategoryQuestion[] = [];
  const ids = () => chosen.map((c) => c.id);
  const take = (q: CategoryQuestion | undefined, reason: string) => {
    if (q && !ids().includes(q.id)) chosen.push({ id: q.id, intent: q.intent, text: q.text, kind: 'generic', reason, origin: 'bank' });
  };
  const broad = usable.find((q) => q.intent === 'best overall') ?? usable[0];
  take(broad, 'Broad visibility in the category (discovery)');
  const tierIntent = tier === 'premium' || tier === 'luxury' ? 'premium' : tier === 'mass' || tier === 'masstige' ? 'value' : null;
  if (tierIntent) take(usable.find((q) => q.intent === tierIntent && !ids().includes(q.id)), `Fits the brand's ${tier} tier`);
  const words = profile ? contentWords([profileText(profile), ...profile.criticisms, ...profile.strengths].join(' ')) : new Set<string>();
  const rest = usable
    .filter((q) => !ids().includes(q.id) && !['value', 'premium', 'trend', 'popularity'].includes(q.intent))
    .map((q, i) => ({ q, i, fit: [...contentWords(q.text)].filter((w) => words.has(w)).length }))
    .sort((a, b) => b.fit - a.fit || a.i - b.i);
  for (const r of rest) {
    if (chosen.length >= GENERIC_QUESTIONS) break;
    take(r.q, r.fit > 0 ? `A need across the category that fits the brand's profile (${r.q.intent})` : `A need across the category (${r.q.intent})`);
  }
  for (const q of usable) if (chosen.length < GENERIC_QUESTIONS) take(q, `A need across the category (${q.intent})`);
  for (const q of bank) {
    if (ids().includes(q.id)) continue;
    notAsked.push({ text: q.text, reason: blocked.get(q.id) ?? `Not chosen: ${GENERIC_QUESTIONS} generic questions are asked, picked for the best fit with the brand's profile` });
  }
  return { chosen, notAsked };
}

/** Words in a curated question that stay when it is reworded for a product type ("organic food brands" -> "organic olive oil brands"). */
const KEEP_BEFORE_BRANDS = new Set(['organic', 'affordable', 'premium', 'luxury', 'gourmet', 'sustainable', 'ethical', 'local', 'artisan', 'independent', 'small', 'healthy', 'cheap', 'budget', 'high-end', 'best', 'top', 'most', 'which', 'what', 'the', 'are', 'some', 'good', 'great', 'new', 'popular', 'trusted', 'reliable']);

/** A curated question reworded for the brand's product type, or null when it names no "brands" to replace. */
export function adaptToType(text: string, type: string): string | null {
  const words = text.split(' ');
  const at = words.findIndex((w) => /^brands\b/i.test(w));
  if (at < 0) return null;
  let start = at;
  while (start > 0 && !KEEP_BEFORE_BRANDS.has(words[start - 1].toLowerCase())) start--;
  return [...words.slice(0, start), type, ...words.slice(at)].join(' ');
}

/**
 * A broad category's question bank, worded for the brand's product type (Brightland audit, 28 Dec 2026: "Which food
 * and beverage brands ..." asked an olive oil brand about all of food). The broad question and the tier question are
 * built on the type; the curated questions are reworded where they say "... brands".
 */
export function typedBank(bank: CategoryQuestion[], type: string, tier: PriceTierName): CategoryQuestion[] {
  const out: CategoryQuestion[] = [{ id: 'type-best', intent: 'best overall', text: `What are the best ${type} brands?`, origin: 'template' }];
  if (tier === 'premium' || tier === 'luxury') out.push({ id: 'type-tier', intent: 'premium', text: `Which ${type} brands are worth paying more for?`, origin: 'template' });
  else if (tier === 'mass' || tier === 'masstige') out.push({ id: 'type-tier', intent: 'value', text: `Which affordable ${type} brands are actually good?`, origin: 'template' });
  for (const q of bank) {
    if (q.intent === 'best overall') continue;
    const text = adaptToType(q.text, type);
    if (text && !out.some((o) => sameQuestion(o.text, text, type))) out.push({ ...q, text });
  }
  return out;
}

/** The 8 questions for this audit: 3 generic and 5 brand-specific, with what was not asked and why. */
export function planQuestions(bank: CategoryQuestion[], ctx: QuestionContext): QuestionPlan {
  const profile = ctx.profile;
  const tier = tierOf(profile?.tier ?? profile?.pricePositioning);
  if (!profile || !profile.recognized) {
    return {
      questions: bank.map((q) => ({ ...q, kind: 'generic', reason: 'Category question; no brand profile was available to choose brand-specific ones', origin: q.origin ?? 'bank' })),
      notAsked: [],
      rejected: [],
    };
  }
  // A broad category asks about what the brand sells: its product type stands in for the category's noun.
  const type = isBroadCategory(ctx.categoryId, ctx.categoryNoun) ? productTypeOf(profile, ctx.categoryId) : null;
  if (type) ctx = { ...ctx, categoryNoun: type, categoryPlural: `${type} brands` };
  const picked = pickGeneric(type ? typedBank(bank, type, tier) : bank, ctx, tier);
  const chosen = type ? picked.chosen.map((q) => ({ ...q, reason: `${q.reason}; worded for the brand's product type (${type}), because the category is broad` })) : picked.chosen;
  const notAsked = picked.notAsked;
  const accepted = chosen.map((q) => q.text);
  const specific: CategoryQuestion[] = [];
  const rejected: { text: string; reason: string }[] = [];
  for (const proposed of profile.proposedQuestions ?? []) {
    if (specific.length >= BRAND_SPECIFIC_QUESTIONS) break;
    const text = proposed.text.trim().replace(/\s+/g, ' ');
    const problem = questionProblem(text, ctx, tier, accepted);
    if (problem) {
      rejected.push({ text, reason: problem });
      continue;
    }
    accepted.push(text);
    specific.push({
      id: '',
      intent: MOMENT_WORDS[proposed.moment],
      text,
      kind: 'brand_specific',
      moment: proposed.moment,
      reason: proposed.why ? `Proposed from the profile: ${proposed.why}` : `Proposed from the brand's profile (${MOMENT_WORDS[proposed.moment]})`,
      origin: 'profile',
    });
  }
  // Fill any failed slot from the templates, preferring a shopping moment not yet covered.
  const candidates = templateCandidates(ctx, tier);
  while (specific.length < BRAND_SPECIFIC_QUESTIONS) {
    const covered = new Set(specific.map((q) => q.moment));
    const ordered = [...candidates.filter((c) => !covered.has(c.moment)), ...candidates.filter((c) => covered.has(c.moment))];
    const next = ordered.find((c) => questionProblem(c.text, ctx, tier, accepted) === null);
    if (!next) break;
    candidates.splice(candidates.indexOf(next), 1);
    accepted.push(next.text);
    specific.push({ id: '', intent: MOMENT_WORDS[next.moment], text: next.text, kind: 'brand_specific', moment: next.moment, reason: `${next.reason} (template, used because a proposed question failed a check)`, origin: 'template' });
  }
  const questions = [...chosen, ...specific].map((q, i) => ({ ...q, id: `q${i + 1}` }));
  const shortfall = specific.length < BRAND_SPECIFIC_QUESTIONS ? `Only ${specific.length} brand-specific question${specific.length === 1 ? '' : 's'} passed every check, so ${questions.length} questions were asked instead of 8.` : undefined;
  return { questions, notAsked, rejected, ...(shortfall ? { shortfall } : {}) };
}

/** Named in X of the counted generic questions and Y of the counted brand-specific ones: shown side by side, never combined. */
export function visibilitySplit(
  questions: CategoryQuestion[],
  rows: { questionId: string; state: string; placement?: { kind: string } }[],
): { generic: { named: number; counted: number }; specific: { named: number; counted: number } } | null {
  if (!questions.some((q) => q.kind === 'brand_specific')) return null;
  const out = { generic: { named: 0, counted: 0 }, specific: { named: 0, counted: 0 } };
  for (const row of rows) {
    if (row.state !== 'counted') continue;
    const q = questions.find((x) => x.id === row.questionId);
    if (!q) continue;
    const side = q.kind === 'brand_specific' ? out.specific : out.generic;
    side.counted += 1;
    if (row.placement && row.placement.kind !== 'absent' && row.placement.kind !== 'cautioned') side.named += 1;
  }
  return out;
}

// ---------- competitors ----------

export interface RivalChoice {
  name: string;
  relation: 'direct' | 'indirect';
  reason: string;
}

export interface CompetitorPlan {
  chosen: RivalChoice[];
  sisters: string[];
  notChosen: { name: string; reason: string }[];
  /** Set when fewer than 3 rivals, or fewer than 2 direct ones, could be chosen. */
  shortfall?: string;
}

/** A rival whose tier Gemini did not give must be named in at least this many brand-specific answers to be chosen. */
export const UNKNOWN_TIER_MIN_ANSWERS = 1;

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * Brands owned by the large beauty and fashion groups (DOCUMENTED from public company information, December 2026;
 * may go out of date). Gemini's profile can miss a sister brand (it left out La Roche-Posay for Aesop, both L'Oréal),
 * so the sister brands are the profile's list joined with this one whenever the parent is one of these groups.
 */
export const KNOWN_GROUPS: Record<string, string[]> = {
  "L'Oréal": ["L'Oréal Paris", 'Lancôme', "Kiehl's", 'La Roche-Posay', 'CeraVe', 'Vichy', 'SkinCeuticals', 'Garnier', 'Maybelline', 'NYX', 'Urban Decay', 'YSL Beauty', 'Giorgio Armani Beauty', 'Kérastase', 'Redken', 'Biotherm', 'Helena Rubinstein', 'IT Cosmetics', 'Youth to the People', 'Aesop', 'Mugler', 'Valentino Beauty', 'Prada Beauty', 'Takami', 'Medik8'],
  'Estée Lauder': ['Estée Lauder', 'Clinique', 'MAC', 'Le Labo', 'Jo Malone London', 'Bobbi Brown', 'La Mer', 'Origins', 'Aveda', 'Tom Ford Beauty', 'Kilian Paris', 'Frédéric Malle', 'Too Faced', 'Smashbox', 'Dr.Jart+', 'The Ordinary', 'Bumble and bumble'],
  Puig: ['Byredo', 'Charlotte Tilbury', "Penhaligon's", "L'Artisan Parfumeur", 'Carolina Herrera', 'Rabanne', 'Jean Paul Gaultier', 'Uriage', 'Dries Van Noten'],
  Unilever: ['Dove', 'Vaseline', 'Tatcha', 'Dermalogica', "Paula's Choice", 'Hourglass', 'Murad', 'Living Proof', 'Kate Somerville'],
  'Procter & Gamble': ['Olay', 'SK-II', 'First Aid Beauty', 'Native', 'Pantene'],
  LVMH: ['Dior', 'Guerlain', 'Givenchy', 'Benefit', 'Fresh', 'Fenty Beauty', 'Acqua di Parma', 'Maison Francis Kurkdjian', 'Make Up For Ever'],
  Shiseido: ['Shiseido', 'Clé de Peau Beauté', 'NARS', 'Drunk Elephant', 'Dr. Dennis Gross', 'Serge Lutens'],
  Galderma: ['Cetaphil', 'Differin', 'Alastin', 'Restylane'],
  Beiersdorf: ['Nivea', 'Eucerin', 'Aquaphor', 'La Prairie', 'Chantecaille'],
  Kenvue: ['Neutrogena', 'Aveeno', 'Clean & Clear'],
  'H&M Group': ['H&M', 'COS', 'Arket', '& Other Stories', 'Weekday', 'Monki'],
  Inditex: ['Zara', 'Massimo Dutti', 'Pull&Bear', 'Bershka', 'Stradivarius', 'Oysho'],
};

const groupKey = (s: string) => norm(s.replace(/\b(groupe?|group|companies|company|inc|sa|plc|corporation|co)\b\.?/gi, ''));

/** The parent's brands from KNOWN_GROUPS (matched loosely: "L'Oreal Groupe" is L'Oréal), or [] for any other parent. */
export function knownGroupBrands(parent: string | undefined): string[] {
  if (!parent) return [];
  const key = groupKey(parent);
  if (!key) return [];
  const hit = Object.keys(KNOWN_GROUPS).find((g) => groupKey(g) === key || (key === 'pg' && g === 'Procter & Gamble') || (key === 'esteelaudercompanies' && g === 'Estée Lauder'));
  return hit ? KNOWN_GROUPS[hit] : [];
}

/** The brand's sister brands: the profile's list joined with the known group list for its parent, without the brand. */
export function sisterBrandsOf(brand: string, parent: string | undefined, listed: string[] = []): string[] {
  const out: string[] = [];
  for (const name of [...listed, ...knownGroupBrands(parent)]) {
    const t = name.trim();
    if (t && norm(t) !== norm(brand) && !out.some((x) => norm(x) === norm(t))) out.push(t);
  }
  return out;
}

/** True when an answer names the brand the way visibility counts it: recommended, or named without a warning. */
export function namedInAnswer(answer: GeminiAnswer, brand: string): boolean {
  const p = placementOf(answer, brand);
  return p.kind === 'recommended' || p.kind === 'mentioned';
}

/**
 * The rivals whose sentiment is searched (RIVALS_SEARCHED, 1 credit each): the ones Gemini named most often in this
 * audit's answers first, then in the plan's order. The Our Place audit (26 Dec 2026) searched Caraway, Staub and Great
 * Jones, two of them never named, and not Le Creuset or All-Clad, which Gemini named in 4 and 5 answers.
 */
export function rivalsToSearch(names: string[], answers: GeminiAnswer[], limit = RIVALS_SEARCHED): string[] {
  const answered = answers.filter((a) => a.status === 'answered');
  return names
    .map((name, i) => ({ name, i, n: answered.filter((a) => namedInAnswer(a, name)).length }))
    .sort((a, b) => b.n - a.n || a.i - b.i)
    .slice(0, limit)
    .map((x) => x.name);
}

/**
 * In a broad category, a rival must sell the brand's product type (Brightland audit, 28 Dec 2026: Giusti, named for
 * vinegar, was compared with an olive oil brand). True when an answer names the rival for a question about the type,
 * or in a sentence that names the type. In a narrow category the category itself is the product type.
 */
export function sellsProductType(name: string, answers: GeminiAnswer[], type: string): boolean {
  // The whole type, singular or plural ("olive oil", "olive oils"): "coconut oil" or "motor oil" is not olive oil.
  const words = type.toLowerCase().split(' ');
  const last = stem(words.pop() ?? '');
  const pattern = new RegExp(`\\b${[...words, last].map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+')}(e?s)?\\b`);
  const about = (text: string) => pattern.test(text.toLowerCase());
  return answers.some((a) => {
    if (a.status !== 'answered' || !namedInAnswer(a, name)) return false;
    if (about(a.question)) return true;
    const sentences = (a.answer ?? '').split(/(?<=[.!?])\s+/).filter((x) => x.toLowerCase().includes(name.toLowerCase()));
    return sentences.some(about);
  });
}

/**
 * Why a brand Gemini named is not a rival, or null when it may be one: a shop, a name too short to identify, or (in a
 * broad category) a brand not shown to sell the brand's product type. Used when rivals are chosen, and again when a
 * saved report is shown.
 */
export function notARival(name: string, answers: GeminiAnswer[], profile: BrandProfile | null, category: CategoryId, label = '', checkType = true): string | null {
  if (tooShortToIdentify(name)) return `Gemini gave only "${name}", too short to tell which brand it means`;
  if (isRetailer(name, answers)) return 'a shop Gemini says to buy from, not a brand that competes; listed under where Gemini says to buy';
  const type = checkType && isBroadCategory(category, label) ? productTypeOf(profile, category) : null;
  if (type && !sellsProductType(name, answers, type)) return `not named for ${type} in this audit's answers, so not shown to sell the same kind of product`;
  return null;
}

/**
 * The brand's competitive set: the profile's direct rivals (same tier and hero products) first, then brands Gemini
 * names in the brand-specific answers, never a sister brand, never a brand more than one tier away. At most 5, at
 * least 2 direct when the profile names them. Returns null with no usable profile, so the caller keeps the older rule.
 */
export function planCompetitors(input: { brand: string; profile: BrandProfile | null; questions: CategoryQuestion[]; answers: GeminiAnswer[]; category?: CategoryId; categoryNoun?: string }): CompetitorPlan | null {
  const { brand, profile, questions, answers } = input;
  const category = input.category ?? 'other';
  const label = input.categoryNoun ?? '';
  if (!profile || !profile.recognized || !(profile.directRivals?.length || questions.some((q) => q.kind === 'brand_specific'))) return null;
  const tier = tierOf(profile.tier ?? profile.pricePositioning);
  const sisters = sisterBrandsOf(brand, profile.parentCompany, profile.sisterBrands ?? []);
  const isSister = (name: string) => sisters.some((s) => norm(s) === norm(name)) || (profile.parentCompany ? norm(profile.parentCompany) === norm(name) : false);
  const isSelf = (name: string) => norm(name) === norm(brand) || mentionsBrand(name, brand);
  const specificIds = new Set(questions.filter((q) => q.kind === 'brand_specific').map((q) => q.id));
  const named = new Map<string, { display: string; all: number; specific: number }>();
  const answered = answers.filter((a) => a.status === 'answered');
  for (const a of answered) {
    // Only brands the answer text really names: a listed brand missing from the text is not a rival (nothing invented).
    for (const r of verifiedRecommendations(a)) {
      const key = norm(r.brand);
      if (!named.has(key)) named.set(key, { display: r.brand, all: 0, specific: 0 });
    }
  }
  // Counted the way visibility counts (recommended or named without a warning), so a rival's counts agree everywhere
  // in the report (All-Clad showed 5, 4 and 4 in the Our Place audit, 26 Dec 2026).
  for (const e of named.values()) {
    for (const a of answered) {
      if (!namedInAnswer(a, e.display)) continue;
      e.all += 1;
      if (specificIds.has(a.questionId)) e.specific += 1;
    }
  }
  const chosen: RivalChoice[] = [];
  const nearTier: RivalChoice[] = [];
  const notChosen: { name: string; reason: string }[] = [];
  const has = (name: string) => chosen.some((c) => norm(c.name) === norm(name));

  const direct = (profile.directRivals ?? [])
    .filter((r) => r.name.trim() && !isSelf(r.name))
    .map((r, i) => ({ r, i, n: named.get(norm(r.name))?.all ?? 0 }))
    .sort((a, b) => b.n - a.n || a.i - b.i);
  for (const { r } of direct) {
    if (isSister(r.name)) continue;
    // The profile says what its rivals sell, but a shop or a one-letter name is still no rival.
    if (tooShortToIdentify(r.name) || isListedRetailer(r.name)) {
      notChosen.push({ name: r.name, reason: notARival(r.name, answered, profile, category, label) ?? 'not a brand that competes' });
      continue;
    }
    const d = tierDistance(tier, tierOf(r.tier));
    if (d !== null && d > 1) {
      notChosen.push({ name: r.name, reason: `${r.tier} tier, more than one step from ${brand}'s ${tier} tier` });
      continue;
    }
    if (has(r.name)) continue;
    const products = r.heroProducts?.length ? r.heroProducts.slice(0, 2).join(' and ').toLowerCase() : 'the same hero products';
    // Direct means the same tier (the plan). A rival one tier away is kept, as an indirect rival.
    if (d === 1) {
      nearTier.push({ name: r.name, relation: 'indirect', reason: `Rival in Gemini's profile, one tier away (${tierOf(r.tier)}): ${products}` });
      continue;
    }
    // A tier that could not be checked is never called direct.
    if (d === null) {
      nearTier.push({ name: r.name, relation: 'indirect', reason: `Rival in Gemini's profile, tier not checked: ${products}` });
      continue;
    }
    chosen.push({ name: r.name, relation: 'direct', reason: `Direct rival in Gemini's profile: ${tierOf(r.tier)}, ${products}` });
  }
  // Same-tier rivals from the profile come first (up to 4), then profile rivals one tier away, then brands found
  // only in the answers.
  chosen.splice(4);
  for (const r of nearTier) if (chosen.length < MAX_RIVALS && !has(r.name)) chosen.push(r);

  const rivalTier = new Map((profile.directRivals ?? []).map((r) => [norm(r.name), tierOf(r.tier)]));
  const indirect = [...named.values()]
    .filter((e) => e.specific > 0 && !isSelf(e.display) && !has(e.display) && !nearTier.some((r) => norm(r.name) === norm(e.display)))
    .sort((a, b) => b.specific - a.specific || b.all - a.all);
  for (const e of indirect) {
    if (chosen.length >= MAX_RIVALS) break;
    if (isSister(e.display)) continue;
    const not = notARival(e.display, answered, profile, category, label);
    if (not) {
      notChosen.push({ name: e.display, reason: not });
      continue;
    }
    const d = tierDistance(tier, rivalTier.get(norm(e.display)) ?? 'unknown');
    if (d !== null && d > 1) continue;
    // Gemini gave no tier for this brand, so the tier rule cannot check it: it needs more than one brand-specific
    // answer to be chosen, and its reason says the tier was not checked.
    if (d === null && e.specific < UNKNOWN_TIER_MIN_ANSWERS) {
      notChosen.push({ name: e.display, reason: `tier not known and named in only ${e.specific} brand-specific answer` });
      continue;
    }
    chosen.push({ name: e.display, relation: 'indirect', reason: `Named by Gemini in the brand-specific answers${d === null ? '; tier not checked' : ''}` });
  }

  for (const e of named.values()) {
    if (isSelf(e.display) || has(e.display) || notChosen.some((n) => norm(n.name) === norm(e.display))) continue;
    if (isSister(e.display)) continue;
    if (e.specific === 0) notChosen.push({ name: e.display, reason: 'named only in the generic answers, not for the questions that fit this brand' });
  }
  const directCount = chosen.filter((c) => c.relation === 'direct').length;
  const shortfall =
    chosen.length < 3 ? `Only ${chosen.length} rival${chosen.length === 1 ? '' : 's'} could be chosen from ${brand}'s competitive set.` : directCount < MIN_DIRECT_RIVALS ? `Only ${directCount} direct rival${directCount === 1 ? '' : 's'} (same tier and hero products) could be chosen.` : undefined;
  // Sister brands shown: the profile's own list, plus any brand from the known group list that Gemini named here.
  const listed = new Set((profile.sisterBrands ?? []).map(norm));
  const shownSisters = sisters.filter((s) => listed.has(norm(s)) || named.has(norm(s)) || (profile.directRivals ?? []).some((r) => norm(r.name) === norm(s)));
  return { chosen, sisters: shownSisters, notChosen: notChosen.slice(0, 8), ...(shortfall ? { shortfall } : {}) };
}

// ---------- sources ----------

/** Subreddits that fit the category and tier, named in the Reddit search so it reaches the right communities. */
export function subredditsFor(category: CategoryId, tier: PriceTierName, profile: BrandProfile | null): string[] {
  // "Fragrance-free" is the opposite of a scent-led brand, so it must not send the search to r/fragrance.
  const text = profile ? profileText(profile).toLowerCase().replace(/fragrance[- ]free|perfume[- ]free|unscented/g, ' ') : '';
  const out: string[] = [];
  if (category === 'skincare') {
    out.push(tier === 'premium' || tier === 'luxury' ? 'SkincareAddictionLux' : 'SkincareAddiction');
    if (/fragrance|perfume|parfum|scent/.test(text)) out.push('fragrance');
    if (/korea|k-beauty|japan|asian/.test(text)) out.push('AsianBeauty');
    if (tier === 'mass' || tier === 'masstige') out.push('30PlusSkinCare');
  } else if (category === 'fashion') {
    out.push('femalefashionadvice', 'malefashionadvice');
    if (tier !== 'mass') out.push('BuyItForLife');
  } else if (category === 'homeware') out.push('HomeDecorating', 'BuyItForLife');
  else if (category === 'cookware') out.push('Cooking', 'BuyItForLife');
  else if (category === 'beverages') out.push('drinks', 'tea', 'Coffee');
  else if (category === 'agencies') out.push('marketing', 'smallbusiness');
  return [...new Set(out)].slice(0, 3);
}

/** What the open-web review search adds for the tier, so luxury brands are read in the press that covers them. */
export function reviewSearchTerms(category: CategoryId, tier: PriceTierName): string {
  if (tier === 'luxury' || tier === 'premium') return category === 'skincare' ? 'beauty editor review' : category === 'fashion' ? 'fashion editor review' : 'expert review';
  if (tier === 'mass' || tier === 'masstige') return 'review honest opinion';
  return 'review honest opinion forum';
}

/** The "best of" list search (+1 credit): what pages rank for when a shopper looks for the brand's hero product. */
export function bestOfQuery(profile: BrandProfile | null, categoryNoun: string, tier: PriceTierName, category: CategoryId = 'other'): string {
  // The kind of product, never the brand's own product name: 'best high-end always pans' found pages about the brand's
  // own pan (Our Place audit, 26 Dec 2026), so it said little about whether lists of pans name the brand.
  const names = productNamesOf(profile, category);
  const entries = [...(profile?.heroProducts ?? []), ...(profile?.products ?? [])];
  const hero = (entries.map((e) => shopperProduct(e, names)).find((x): x is string => !!x) ?? categoryNoun).toLowerCase();
  return `best ${tierWord(tier)} ${hero} ${new Date().getUTCFullYear()}`.replace(/\s+/g, ' ').trim();
}

// ---------- site questions ----------

export interface SiteQuestion {
  id: string;
  topic: string;
  text: string;
}

const SITE_QUESTIONS: Partial<Record<CategoryId, [string, string][]>> = {
  skincare: [
    ['ingredients', 'What ingredients are in the products, and what does each do?'],
    ['sensitive skin', 'Are the products suitable for sensitive skin?'],
    ['how to use', 'How should each product be used, and in what order?'],
    ['which product', 'Which product should I choose for my skin type or need?'],
    ['sizes and refills', 'What sizes are available, and are there refills?'],
    ['value', 'Why are the products priced as they are, and what do I get for the money?'],
    ['sustainability', 'What does the brand do about sustainability and packaging?'],
    ['where to buy', 'Where can I buy the products?'],
    ['gifting', 'Which products or sets make a good gift?'],
  ],
  fashion: [
    ['materials', 'What materials are the clothes made from?'],
    ['fit and sizing', 'How do the clothes fit, and is there a size guide?'],
    ['care', 'How should I care for and wash each piece?'],
    ['which product', 'Which pieces suit an occasion or a style?'],
    ['value', 'Why are the clothes priced as they are, and how long do they last?'],
    ['sustainability', 'What does the brand do about sustainability and production?'],
    ['returns', 'What is the returns and exchange policy?'],
    ['where to buy', 'Where can I buy the clothes, in store or online?'],
    ['gifting', 'Are there gift cards or pieces that make a good gift?'],
  ],
  homeware: [
    ['materials', 'What are the pieces made from?'],
    ['sizes', 'What are the sizes and dimensions of each piece?'],
    ['care', 'How should I clean and care for each piece?'],
    ['which product', 'Which pieces suit a room, a space or a style?'],
    ['value', 'Why are the pieces priced as they are, and how long do they last?'],
    ['sustainability', 'What does the brand do about sustainability and production?'],
    ['delivery', 'How is delivery handled, and is assembly needed?'],
    ['returns', 'What is the returns policy?'],
    ['where to buy', 'Where can I buy the pieces, in store or online?'],
  ],
  cookware: [
    ['materials', 'What are the pans made from, and are the coatings safe?'],
    ['compatibility', 'Do they work on induction, and are they oven-safe?'],
    ['care', 'How should I clean them, and are they dishwasher-safe?'],
    ['which product', 'Which piece or set should I choose for how I cook?'],
    ['value', 'Why are they priced as they are, and how long do they last?'],
    ['warranty', 'What warranty comes with them?'],
    ['returns', 'What is the returns policy?'],
    ['where to buy', 'Where can I buy them?'],
  ],
  agencies: [
    ['services', 'What services does the agency offer?'],
    ['clients', 'Which industries and kinds of clients does it work with?'],
    ['work', 'Where can I see examples of its work or case studies?'],
    ['pricing', 'How does it price its work, and what does an engagement look like?'],
    ['process', 'How does a project run, and how long does it take?'],
    ['team', 'Who is on the team, and where are they based?'],
    ['getting started', 'How do I start working with the agency?'],
  ],
};

/**
 * Site questions for the categories that run on the written-questions path ("other"), by the form category's noun
 * (lib/categories.ts). Without these, a restaurant or a travel brand was checked against a product shop's
 * questions ("What is the returns policy?"). Quality pass, 25 Dec 2026.
 */
const SITE_QUESTIONS_BY_NOUN: Record<string, [string, string][]> = {
  'food and beverage': [
    ['ingredients', 'What ingredients are in the products, and what allergens do they contain?'],
    ['dietary needs', 'Which products suit dietary needs such as vegan, gluten-free or low sugar?'],
    ['nutrition', 'What is the nutrition information for each product?'],
    ['which product', 'Which flavours or products should I try first?'],
    ['storage', 'How should the products be stored, and how long do they keep?'],
    ['value', 'Why are the products priced as they are, and what do I get for the money?'],
    ['sourcing', 'Where do the ingredients come from, and how are they produced?'],
    ['where to buy', 'Where can I buy the products?'],
  ],
  'restaurant and hospitality': [
    ['menu', 'What is on the menu, and what does it cost?'],
    ['dietary needs', 'Are there options for dietary needs or allergies?'],
    ['booking', 'How do I book a table or a stay, and is booking needed?'],
    ['locations', 'Where are the locations, and when are they open?'],
    ['groups', 'Can it host groups, events or private dining?'],
    ['delivery', 'Is there takeaway or delivery?'],
    ['accessibility', 'Is the venue accessible?'],
  ],
  car: [
    ['models', 'Which models and versions are available, and at what price?'],
    ['running costs', 'What does it cost to run, in fuel or charging?'],
    ['safety', 'How safe is it, and what safety ratings does it have?'],
    ['warranty', 'What warranty and servicing come with it?'],
    ['which model', 'Which model suits my needs?'],
    ['test drive', 'How do I book a test drive or find a dealer?'],
    ['finance', 'What finance or leasing options are there?'],
  ],
  'consumer electronics': [
    ['specifications', 'What are the specifications of each product?'],
    ['which product', 'Which model should I choose for my needs?'],
    ['compatibility', 'What does it work with, and what do I need to set it up?'],
    ['warranty', 'What warranty and repair support come with it?'],
    ['updates', 'How long will it get software updates?'],
    ['value', 'Why is it priced as it is, compared with other models?'],
    ['returns', 'What is the returns policy?'],
    ['where to buy', 'Where can I buy it?'],
  ],
  'health and wellness': [
    ['ingredients', 'What is in the products, and in what amounts?'],
    ['evidence', 'Are the products tested or certified by a third party?'],
    ['suitability', 'Who are the products for, and who should not use them?'],
    ['how to use', 'How should each product be used or taken?'],
    ['which product', 'Which product should I choose for my need?'],
    ['value', 'Why are the products priced as they are, and is there a subscription?'],
    ['returns', 'What is the returns or refund policy?'],
    ['where to buy', 'Where can I buy the products?'],
  ],
  'travel and leisure': [
    ['included', 'What is included in the price?'],
    ['cancellation', 'What is the cancellation and change policy?'],
    ['which option', 'Which trip, room or package suits my plans?'],
    ['locations', 'Where does it operate, and how do I get there?'],
    ['who for', 'Is it suitable for families, couples or groups?'],
    ['accessibility', 'Is it accessible for people with reduced mobility?'],
    ['booking', 'How do I book, and when do I pay?'],
  ],
};


const GENERIC_SITE_QUESTIONS: [string, string][] = [
  ['materials or ingredients', 'What are the products made from?'],
  ['suitability', 'Who are the products for, and what are they suitable for?'],
  ['how to use', 'How should the products be used or cared for?'],
  ['which product', 'Which product should I choose for my needs?'],
  ['value', 'Why are the products priced as they are, and what do I get for the money?'],
  ['sustainability', 'What does the brand do about sustainability?'],
  ['returns', 'What is the returns policy?'],
  ['where to buy', 'Where can I buy the products?'],
];

/** The questions a brand's own site should answer, for the category. Customer concerns from the audit are added to these. */
export function siteQuestionsFor(category: CategoryId, categoryNoun?: string): SiteQuestion[] {
  const byNoun = category === 'other' && categoryNoun ? SITE_QUESTIONS_BY_NOUN[categoryNoun.trim().toLowerCase()] : undefined;
  const list = byNoun ?? SITE_QUESTIONS[category] ?? GENERIC_SITE_QUESTIONS;
  return list.map(([topic, text], i) => ({ id: `s${i + 1}`, topic, text }));
}

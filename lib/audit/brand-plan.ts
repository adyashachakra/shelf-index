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
import { verifiedRecommendations } from '../scoring/visibility';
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

/** Why a question is outside the brand's range as Gemini's profile describes it, or null when it fits. */
export function rangeConflict(text: string, profile: BrandProfile, category: CategoryId): string | null {
  const known = profileText(profile);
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
  const ingredients = new Set(profileText.match(INGREDIENT_HINTS) ?? []);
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
  const language = languageProblem(text);
  if (language) return language;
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

function lcFirst(s: string): string {
  return s.length > 1 && s[1] === s[1].toLowerCase() ? s.charAt(0).toLowerCase() + s.slice(1) : s;
}

/** Templates, used only for a slot whose proposed question failed a check. Built from the profile, in moment order. */
export function templateCandidates(ctx: QuestionContext, tier: PriceTierName): { text: string; moment: QuestionMoment; reason: string }[] {
  const p = ctx.profile;
  const hero = [...(p?.heroProducts ?? []), ...(p?.products ?? [])].map((h) => lcFirst(h.trim())).filter(Boolean);
  const known = (p?.knownFor ?? []).map((k) => lcFirst(k.trim())).filter(Boolean);
  const word = tierWord(tier);
  const giftable = !['agencies', 'other'].includes(ctx.categoryId);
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
  if (hero[2]) out.push({ text: `Which ${hero[2]} are worth the money?`, moment: 'ready_to_buy', reason: `Hero product: ${hero[2]}` });
  out.push({ text: `Which ${ctx.categoryPlural} are worth the money?`, moment: 'ready_to_buy', reason: 'Ready to buy' });
  out.push({ text: `Where can I find good ${word} ${ctx.categoryNoun}?`, moment: 'discovery', reason: 'Discovery' });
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
  const { chosen, notAsked } = pickGeneric(bank, ctx, tier);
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

/**
 * The brand's competitive set: the profile's direct rivals (same tier and hero products) first, then brands Gemini
 * names in the brand-specific answers, never a sister brand, never a brand more than one tier away. At most 5, at
 * least 2 direct when the profile names them. Returns null with no usable profile, so the caller keeps the older rule.
 */
export function planCompetitors(input: { brand: string; profile: BrandProfile | null; questions: CategoryQuestion[]; answers: GeminiAnswer[] }): CompetitorPlan | null {
  const { brand, profile, questions, answers } = input;
  if (!profile || !profile.recognized || !(profile.directRivals?.length || questions.some((q) => q.kind === 'brand_specific'))) return null;
  const tier = tierOf(profile.tier ?? profile.pricePositioning);
  const sisters = sisterBrandsOf(brand, profile.parentCompany, profile.sisterBrands ?? []);
  const isSister = (name: string) => sisters.some((s) => norm(s) === norm(name)) || (profile.parentCompany ? norm(profile.parentCompany) === norm(name) : false);
  const isSelf = (name: string) => norm(name) === norm(brand) || mentionsBrand(name, brand);
  const specificIds = new Set(questions.filter((q) => q.kind === 'brand_specific').map((q) => q.id));
  const named = new Map<string, { display: string; all: number; specific: number }>();
  for (const a of answers) {
    if (a.status !== 'answered') continue;
    // Only brands the answer text really names: a listed brand missing from the text is not a rival (nothing invented).
    for (const r of verifiedRecommendations(a)) {
      const key = norm(r.brand);
      const e = named.get(key) ?? { display: r.brand, all: 0, specific: 0 };
      e.all += 1;
      if (specificIds.has(a.questionId)) e.specific += 1;
      named.set(key, e);
    }
  }
  const chosen: RivalChoice[] = [];
  const nearTier: RivalChoice[] = [];
  const notChosen: { name: string; reason: string }[] = [];
  const has = (name: string) => chosen.some((c) => norm(c.name) === norm(name));
  const answersText = (name: string) => {
    const e = named.get(norm(name));
    return e ? `named in ${e.all} of ${answers.filter((a) => a.status === 'answered').length} Gemini answers` : 'not named in this audit\'s Gemini answers';
  };

  const direct = (profile.directRivals ?? [])
    .filter((r) => r.name.trim() && !isSelf(r.name))
    .map((r, i) => ({ r, i, n: named.get(norm(r.name))?.all ?? 0 }))
    .sort((a, b) => b.n - a.n || a.i - b.i);
  for (const { r } of direct) {
    if (isSister(r.name)) continue;
    const d = tierDistance(tier, tierOf(r.tier));
    if (d !== null && d > 1) {
      notChosen.push({ name: r.name, reason: `${r.tier} tier, more than one step from ${brand}'s ${tier} tier` });
      continue;
    }
    if (has(r.name)) continue;
    const products = r.heroProducts?.length ? r.heroProducts.slice(0, 2).join(' and ').toLowerCase() : 'the same hero products';
    // Direct means the same tier (the plan). A rival one tier away is kept, as an indirect rival.
    if (d === 1) {
      nearTier.push({ name: r.name, relation: 'indirect', reason: `Rival in Gemini's profile, one tier away (${tierOf(r.tier)}): ${products}; ${answersText(r.name)}` });
      continue;
    }
    // A tier that could not be checked is never called direct.
    if (d === null) {
      nearTier.push({ name: r.name, relation: 'indirect', reason: `Rival in Gemini's profile, tier not checked: ${products}; ${answersText(r.name)}` });
      continue;
    }
    chosen.push({ name: r.name, relation: 'direct', reason: `Direct rival in Gemini's profile: ${tierOf(r.tier)}, ${products}; ${answersText(r.name)}` });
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
    const d = tierDistance(tier, rivalTier.get(norm(e.display)) ?? 'unknown');
    if (d !== null && d > 1) continue;
    // Gemini gave no tier for this brand, so the tier rule cannot check it: it needs more than one brand-specific
    // answer to be chosen, and its reason says the tier was not checked.
    if (d === null && e.specific < UNKNOWN_TIER_MIN_ANSWERS) {
      notChosen.push({ name: e.display, reason: `tier not known and named in only ${e.specific} brand-specific answer` });
      continue;
    }
    chosen.push({ name: e.display, relation: 'indirect', reason: `Named by Gemini in ${e.specific} of the brand-specific answers (${e.all} ${e.all === 1 ? 'answer' : 'answers'} in all)${d === null ? '; tier not checked' : ''}` });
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
export function bestOfQuery(profile: BrandProfile | null, categoryNoun: string, tier: PriceTierName): string {
  const hero = (profile?.heroProducts?.[0] ?? profile?.products?.[0] ?? categoryNoun).toLowerCase();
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

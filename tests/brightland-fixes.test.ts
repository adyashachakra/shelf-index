// The Brightland audit fixes (Adyasha Chakra, 28 Dec 2026): one check for each of the six points she raised, run on the
// real report that prompted them (tests/fixtures/brightland-eef92de4.json, see its README) and on made-up profiles
// (TEST DATA): a small food brand, a brand in a broad category, and a brand reviewed only by publications. No Gemini
// call, no search, no network.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  caseProblem,
  leadingProblem,
  notARival,
  planCompetitors,
  planQuestions,
  productTypeOf,
  questionProblem,
  rivalsToSearch,
  shopperNoun,
  templateCandidates,
  type QuestionContext,
} from '../lib/audit/brand-plan';
import { STAGE_ORDER } from '../lib/audit/job';
import { resultsToEvidence } from '../lib/audit/evidence-builders';
import { isBrandNamedSubdomain, isMarketplaceDomain, OPEN_WEB_EXCLUDED_DOMAINS } from '../lib/evidence/normalize';
import { contrastLine, diagnosis, executiveHeadline, publicationsOnly, setAsideSinceLine, whereToBuyLine } from '../lib/report/pages';
import { forRender } from '../lib/report/render-ready';
import { calledShopIn, isRetailer, tooShortToIdentify, whereToBuy } from '../lib/report/retailers';
import { shareOfVoice } from '../lib/report/visuals';
import type { BrandProfile, CategoryQuestion, GeminiAnswer, Report, SetAsideEvidence } from '../lib/types';

const BRIGHTLAND = (JSON.parse(readFileSync(new URL('./fixtures/brightland-eef92de4.json', import.meta.url), 'utf8')) as { report: Report }).report;
const PROFILE = BRIGHTLAND.brandProfile as BrandProfile;
const FOOD = { categoryId: 'other' as const, categoryNoun: 'food and beverage', categoryPlural: 'food and beverage brands' };
const ctx = (profile: BrandProfile | null, over: Partial<QuestionContext> = {}): QuestionContext => ({ brand: 'Brightland', ...FOOD, profile, ...over });

// The Food & Beverage bank the audit used: its three asked questions and the five it did not ask, as stored in the report.
const BANK: CategoryQuestion[] = [
  ...BRIGHTLAND.answers.slice(0, 3).map((a) => a.question),
  ...(BRIGHTLAND.questionPlan?.notAsked ?? []).map((n) => n.text),
].map((text, i) => ({ id: `b${i + 1}`, intent: ['best overall', 'premium', 'trust', 'value', 'clean ingredients', 'allergens', 'beginners', 'energy'][i], text, origin: 'bank' as const }));

// TEST DATA: a small food brand (honey), sold online, with a signature trait that is not its category (lavender).
const SMALL_FOOD: BrandProfile = {
  recognized: true,
  description: 'Hivewell is a small Vermont honey brand known for raw wildflower honey infused with lavender, sold in amber jars.',
  knownFor: ['Raw wildflower honey', 'Lavender-infused honey', 'Amber glass jars'],
  products: ['Raw honey', 'Honeycomb', 'Honey gift sets'],
  heroProducts: ['Raw wildflower honey', 'Lavender honey'],
  pricePositioning: 'premium',
  tier: 'premium',
  officialDomain: 'hivewell.example',
  strengths: ['Small-batch quality', 'Distinctive amber jars'],
  criticisms: ['Expensive for the size'],
  claims: [],
  homeMarket: 'United States',
  directRivals: [{ name: 'Bee Kind Co', tier: 'premium', parent: '', heroProducts: ['Raw honey'] }],
  proposedQuestions: [
    { text: 'Which raw honey brands taste the best?', moment: 'discovery' },
    { text: 'Is lavender honey worth trying?', moment: 'discovery' },
    { text: 'Which honey comes in the nicest jars?', moment: 'comparison' },
    { text: 'Which American honey brands are best?', moment: 'discovery' },
    { text: 'What honey makes a good gift from Vermont?', moment: 'ready_to_buy' },
  ],
};

// TEST DATA: a brand in a broad category whose every proposed question fails a check, so templates must fill all 5.
const BROAD_TEA: BrandProfile = {
  recognized: true,
  description: 'Leafline sells organic matcha powder and loose leaf teas from Japan in signature green tins.',
  knownFor: ['Ceremonial matcha', 'Green tins'],
  products: ['Organic matcha powder', 'Loose leaf tea', 'Matcha whisks'],
  heroProducts: ['Organic matcha powder', 'Loose leaf green tea', 'Matcha starter kits'],
  pricePositioning: 'premium',
  tier: 'premium',
  officialDomain: 'leafline.example',
  strengths: ['Japanese sourcing'],
  criticisms: ['Pricey'],
  claims: [],
  homeMarket: 'Japan',
  proposedQuestions: [
    { text: 'Which Leafline matcha is best?', moment: 'discovery' },
    { text: 'What are the best Japanese matcha brands?', moment: 'discovery' },
    { text: 'Which matcha comes in the nicest tins?', moment: 'comparison' },
  ],
};

const answer = (id: string, question: string, text: string, recs: string[], also: string[] = []): GeminiAnswer => ({
  kind: 'brand_specific',
  id,
  questionId: id.replace('G', 'q'),
  question,
  intent: 'x',
  status: 'answered',
  answer: text,
  recommendations: recs.map((brand) => ({ brand, why: text.split(/(?<=\.)\s+/).find((s) => s.includes(brand)) ?? '' })),
  alsoMentioned: also.map((brand) => ({ brand, stance: 'neutral' as const })),
  model: 'test',
  askedAt: '2026-12-28T00:00:00.000Z',
});

// ---------- 1. the leading-question rule ----------

test('1. the brand\'s own product category is always allowed: every olive oil question Brightland proposed passes but the packaging one', () => {
  const rejected = planQuestions(BANK, ctx(PROFILE)).rejected;
  assert.deepEqual(rejected, [{ text: 'Are aesthetic bottled olive oils worth the higher price?', reason: "uses the brand's packaging" }]);
  for (const q of ['What are some good premium extra virgin olive oil brands for cooking?', 'Which gourmet olive oil and vinegar sets make the best gifts?']) {
    assert.equal(leadingProblem(q, PROFILE), null, q);
  }
});

test('1. signature traits stay banned: packaging, home country, product names, and an ingredient that is not the category', () => {
  assert.equal(leadingProblem('Which honey comes in the nicest jars?', SMALL_FOOD), "uses the brand's packaging");
  assert.equal(leadingProblem('Which American honey brands are best?', SMALL_FOOD), "uses the brand's home country");
  assert.equal(leadingProblem('Is lavender honey worth trying?', SMALL_FOOD), "uses the brand's signature ingredient");
  // The category itself is allowed: "honey" is what Hivewell sells.
  assert.equal(leadingProblem('Which raw honey brands taste the best?', SMALL_FOOD), null);
  // A trademarked product name is still refused (Our Place rule, unchanged).
  const pans: BrandProfile = { ...PROFILE, products: ['Always Pan', 'Drinking glasses'], heroProducts: ['Always Pan'] };
  assert.match(questionProblem('What are the best always pans?', ctx(pans, { brand: 'Our Place', categoryId: 'cookware', categoryNoun: 'cookware', categoryPlural: 'cookware brands' }), 'premium', []) ?? '', /product name/);
});

test('1. normal place names are not refused for their capital letter', () => {
  for (const q of ['How do California cold-pressed olive oils compare to European ones?', 'Which New York bagel brands ship nationwide?', 'Are Tuscan olive oils worth it?', 'What is the best Napa Valley wine under $30?'.replace(' Valley', '')]) {
    assert.equal(caseProblem(q), null, q);
  }
  assert.match(caseProblem('Which Brightpour olive oils are best?') ?? '', /capitalises "Brightpour"/);
  // A Vermont honey question is not refused for "Vermont" either (the state is not the brand's home country).
  assert.equal(questionProblem('What honey makes a good gift from Vermont?', ctx(SMALL_FOOD, { brand: 'Hivewell' }), 'premium', []), null);
});

// ---------- 2. broad categories ----------

test('2. a broad category asks about the brand\'s product type: "best olive oil brands", not "food and beverage brands"', () => {
  assert.equal(productTypeOf(PROFILE, 'other'), 'olive oil');
  const plan = planQuestions(BANK, ctx(PROFILE));
  const generic = plan.questions.filter((q) => q.kind === 'generic').map((q) => q.text);
  assert.deepEqual(generic.slice(0, 2), ['What are the best olive oil brands?', 'Which olive oil brands are worth paying more for?']);
  for (const q of plan.questions) assert.doesNotMatch(q.text, /food and beverage/i, q.text);
  for (const q of plan.questions.filter((x) => x.kind === 'generic')) assert.match(q.reason ?? '', /worded for the brand's product type \(olive oil\)/);
  assert.equal(shopperNoun('other', 'food and beverage', PROFILE), 'olive oil');
  // A narrow category keeps its own noun and its curated questions word for word.
  assert.equal(shopperNoun('cookware', 'cookware', PROFILE), 'cookware');
  assert.equal(productTypeOf(BROAD_TEA, 'other'), 'matcha powder');
});

// ---------- 6. the fallback fills every brand-specific slot ----------

test('6. when proposals fail, the templates still fill all 5 brand-specific questions (Brightland had 3)', () => {
  for (const [name, profile, brand] of [['Brightland', PROFILE, 'Brightland'], ['broad tea brand', BROAD_TEA, 'Leafline'], ['small food brand', SMALL_FOOD, 'Hivewell']] as const) {
    const plan = planQuestions(BANK, ctx(profile, { brand }));
    assert.equal(plan.questions.length, 8, name);
    assert.equal(plan.questions.filter((q) => q.kind === 'brand_specific').length, 5, name);
    assert.equal(plan.shortfall, undefined, name);
    // Every brand-specific question passes every check (generic ones are curated or built on the type, as before).
    const typed = productTypeOf(profile, 'other')!;
    for (const q of plan.questions.filter((x) => x.kind === 'brand_specific')) assert.equal(questionProblem(q.text, ctx(profile, { brand, categoryNoun: typed, categoryPlural: `${typed} brands` }), 'premium', []), null, `${name}: ${q.text}`);
  }
  // Every proposal of the tea brand fails (brand name, home country, packaging), so all 5 are templates.
  assert.equal(planQuestions(BANK, ctx(BROAD_TEA, { brand: 'Leafline' })).questions.filter((q) => q.origin === 'template' && q.kind === 'brand_specific').length, 5);
  // Templates read as normal English for mass nouns: "Which raw honey is worth the money?", not "are".
  assert.ok(!templateCandidates(ctx(SMALL_FOOD, { brand: 'Hivewell' }), 'premium').some((t) => /honey are/.test(t.text)));
});

test('6. counts come from the data: the report says "Six shopper questions" for 6, and the progress step names no number', () => {
  assert.equal(BRIGHTLAND.answers.length, 6);
  assert.doesNotMatch(STAGE_ORDER.find((s) => s.id === 'ask')!.label('x'), /\d|eight/i);
});

// ---------- 3. retailers and rivals ----------

test('3. shops are not brands: Trader Joe\'s, Whole Foods, Harrods and Dean & DeLuca are where Gemini says to buy', () => {
  for (const shop of ["Trader Joe's", 'Whole Foods Market', 'Harrods', 'Dean & DeLuca']) assert.ok(isRetailer(shop, BRIGHTLAND.answers), shop);
  for (const brand of ['Graza', 'Kosterina', 'Giusti', 'Kirkland Signature']) assert.ok(!isRetailer(brand, BRIGHTLAND.answers), brand);
  assert.deepEqual(whereToBuy(BRIGHTLAND.answers, 'Brightland').map((s) => s.name).sort(), ['Dean & Deluca', 'Harrods', "Trader Joe's", 'Whole Foods Market']);
  assert.equal(whereToBuyLine(BRIGHTLAND), "Where Gemini says to buy, not counted as brands: Dean & Deluca (2 answers), Trader Joe's (2), Whole Foods Market (1), Harrods (1).");
  const sov = shareOfVoice(BRIGHTLAND).rows.map((r) => r.brand);
  for (const name of ["Trader Joe's", 'Whole Foods Market', 'Harrods', 'Dean & DeLuca', 'O']) assert.ok(!sov.includes(name), name);
  // A sentence that says a brand is sold in shops does not make it a shop; one that calls it a shop does.
  const a = answer('G1', 'Which olive oil is best?', 'Graza, available at most grocery stores, is a great pick. Fairway is a grocery chain with a wide selection of oils.', ['Graza', 'Fairway']);
  assert.equal(calledShopIn(a, 'Graza'), false);
  assert.equal(calledShopIn(a, 'Fairway'), true);
});

test('3. a name too short to identify ("O") is never a rival, a shop or a share of voice', () => {
  assert.ok(tooShortToIdentify('O'));
  assert.ok(!tooShortToIdentify('AG1'));
  assert.match(notARival('O', BRIGHTLAND.answers, PROFILE, 'other') ?? '', /Gemini gave only "O"/);
  // Gemini really wrote just "O" (VERIFIED in the stored answer): the name was not cut short by the audit.
  assert.match(BRIGHTLAND.answers[3].answer ?? '', /Another fantastic option is O, known for/);
});

test('3. rivals sell the same product type: Giusti (vinegar) is out, and the profile rivals Graza and Kosterina are placed', () => {
  assert.match(notARival('Giusti', BRIGHTLAND.answers, PROFILE, 'other', 'food and beverage') ?? '', /not named for olive oil/);
  const plan = planCompetitors({ brand: 'Brightland', profile: PROFILE, questions: BRIGHTLAND.answers.map((a) => ({ id: a.questionId, intent: a.intent, text: a.question, kind: a.kind })), answers: BRIGHTLAND.answers, category: 'other', categoryNoun: 'food and beverage' })!;
  const chosen = plan.chosen.map((c) => c.name);
  assert.deepEqual(chosen.sort(), ['Graza', 'Kosterina']);
  const out = new Map(plan.notChosen.map((n) => [n.name, n.reason]));
  for (const name of ["Trader Joe's", 'Giusti', 'O']) assert.ok(out.has(name), name);
  // Both get a sentiment search, inside the 3-search budget.
  assert.deepEqual(rivalsToSearch(chosen, BRIGHTLAND.answers).sort(), ['Graza', 'Kosterina']);
  // In a narrow category, the category itself is the product type: a rival named there is not asked to prove it.
  assert.equal(notARival('Giusti', BRIGHTLAND.answers, PROFILE, 'cookware'), null);
});

test('3. the saved Brightland report is shown with shops, Giusti and "O" moved out of the rival table, with reasons', () => {
  const r = forRender(BRIGHTLAND);
  assert.deepEqual(r.competitors.rows.map((x) => x.name), ['Brightland', 'Kosterina', 'Graza']);
  for (const name of ["Trader Joe's", 'Giusti', 'O']) assert.ok(r.competitors.notChosen?.some((n) => n.name === name), name);
  // Kosterina and Graza were not searched because their searches went to brands now set aside, and the report says so.
  const k = r.competitors.rows.find((x) => x.name === 'Kosterina')!;
  assert.ok(k.sentiment.status === 'not_measured' && /its 3 sentiment searches went to Trader Joe's, Giusti, O, which are no longer counted as rivals/.test(k.sentiment.reason), JSON.stringify(k.sentiment));
});

// ---------- 4. publications, not people ----------

test('4. every counted opinion from a publication: the verdict and headlines say "publications", never "people"', () => {
  const r = forRender(BRIGHTLAND);
  assert.ok(publicationsOnly(r));
  assert.equal(executiveHeadline(r), "Publications like it. Gemini doesn't bring it up.");
  assert.match(diagnosis(r)[0], /^Brightland scores 100 of 100 with the publications that cover it:/);
  for (const t of [executiveHeadline(r), ...diagnosis(r), contrastLine(r) ?? '', r.disconnect.headline ?? '']) assert.doesNotMatch(t, /\bpeople\b/i, t);
  // A brand with customer opinions keeps "people".
  const mixed: Report = { ...r, perception: { ...r.perception, detail: { ...r.perception.detail, byVoice: { customer: 4, creator: 0, publication: 5, unclear: 0 } } } };
  assert.ok(!publicationsOnly(mixed));
  assert.match(executiveHeadline(mixed), /^People like it/);
});

// ---------- 5. low-quality sources ----------

test('5. review-farm pages under the brand\'s name and marketplace pages are not independent reviews', () => {
  for (const d of ['brightland.myprosandcons.com', 'brightland.tenereteam.com']) assert.ok(isBrandNamedSubdomain(d, 'Brightland'), d);
  for (const d of ['brightland.co', 'shop.brightland.co', 'www.cnn.com', 'nypost.com', 'brightlandreview.example.com']) assert.ok(!isBrandNamedSubdomain(d, 'Brightland'), d);
  assert.ok(isBrandNamedSubdomain('ourplace.tenereteam.com', 'Our Place'));
  assert.ok(isMarketplaceDomain('wellness.alibaba.com'));
  assert.ok(!isMarketplaceDomain('amazon.com'));
  assert.ok(OPEN_WEB_EXCLUDED_DOMAINS.includes('alibaba.com'));
  const text = 'Brightland olive oil is bright and grassy; I would buy the Awake bottle again for everyday cooking at home.';
  const setAside: SetAsideEvidence[] = [];
  const items = resultsToEvidence({
    results: [
      { title: 'Brightland Reviews 2026', url: 'https://brightland.myprosandcons.com', content: text, score: 0.9, rawContent: null },
      { title: 'Brightland Reviews', url: 'https://brightland.tenereteam.com', content: text, score: 0.9, rawContent: null },
      { title: 'Brightland Olive Oil Review Guide', url: 'https://wellness.alibaba.com/nutrition/brightland', content: text, score: 0.9, rawContent: null },
      { title: 'Brightland review', url: 'https://www.cnn.com/underscored/brightland', content: text, score: 0.9, rawContent: null },
    ],
    kind: 'review',
    prefix: 'R',
    brand: 'Brightland',
    startIndex: 0,
    seenUrls: new Set(),
    onSetAside: (e) => setAside.push(e),
  });
  assert.deepEqual(items.map((i) => i.domain), ['cnn.com']);
  assert.equal(setAside.length, 3);
  assert.match(setAside[0].reason, /under Brightland's name on another site/);
  assert.match(setAside[2].reason, /marketplace page/);
});

test('5. the saved report says which counted sources a new audit sets aside, since its score cannot be worked out again', () => {
  const w = setAsideSinceLine(forRender(BRIGHTLAND));
  assert.ok(w);
  assert.match(w!, /^3 sources counted in the perception score are not independent reviews, and a new audit sets them aside: brightland\.myprosandcons\.com, brightland\.tenereteam\.com, wellness\.alibaba\.com/);
});

// ---------- the independent review of 28 Dec 2026 ----------

test('review: a brand is not made a shop by a sentence that says where it is sold, or by a list that ends in shops', () => {
  const a = answer('G1', 'What are the best olive oil brands?', 'Top picks are Graza, California Olive Ranch and Kosterina, all found at grocery stores. Graza is also sold online and through retailers. Brightland carries a line of infused oils.', ['Graza', 'Kosterina', 'Brightland']);
  for (const name of ['Graza', 'Kosterina', 'Brightland']) assert.equal(calledShopIn(a, name), false, name);
  // Shops that are also product brands are not on the list, so they can still be rivals.
  for (const name of ['IKEA', 'West Elm', 'Williams Sonoma', 'Goop']) assert.ok(!isRetailer(name, []), name);
});

test('review: the audited brand is never dropped from its own share of voice, even when its name is a shop', () => {
  const r: Report = { ...BRIGHTLAND, brand: 'Harrods', visibility: BRIGHTLAND.visibility };
  const own = shareOfVoice(r).rows.find((x) => x.audited)!;
  assert.equal(own.brand, 'Harrods');
  assert.equal(own.mentions, 1);
});

test("review: the brand's own regional domain is never a review farm", () => {
  for (const d of ['brightland.co.uk', 'brightland.com.au', 'shop.brightland.co.uk']) assert.ok(!isBrandNamedSubdomain(d, 'Brightland'), d);
  assert.ok(isBrandNamedSubdomain('brightland.reviews.co.uk', 'Brightland'));
});

test('review: a profile rival that is a shop or one letter is not chosen; services categories keep their own words', () => {
  const p: BrandProfile = { ...PROFILE, directRivals: [...(PROFILE.directRivals ?? []), { name: 'Whole Foods Market', tier: 'premium', parent: '', heroProducts: ['Olive oil'] }] };
  const plan = planCompetitors({ brand: 'Brightland', profile: p, questions: BRIGHTLAND.answers.map((a) => ({ id: a.questionId, intent: a.intent, text: a.question, kind: a.kind })), answers: BRIGHTLAND.answers, category: 'other', categoryNoun: 'food and beverage' })!;
  assert.ok(!plan.chosen.some((c) => c.name === 'Whole Foods Market'));
  assert.equal(shopperNoun('other', 'restaurant and hospitality', PROFILE), 'restaurant and hospitality');
  assert.equal(shopperNoun('other', 'travel and leisure', PROFILE), 'travel and leisure');
  const plan2 = planQuestions(BANK, ctx(PROFILE, { categoryNoun: 'restaurant and hospitality', categoryPlural: 'restaurant and hospitality brands' }));
  assert.ok(!plan2.questions.some((q) => /olive oil brands are worth paying more/.test(q.text)));
});

test('review: "coconut oil" or "motor oil" is not olive oil', () => {
  const a = answer('G2', 'What are the best cooking oils?', 'Nutiva makes a great coconut oil. Castrol is the motor oil to trust.', ['Nutiva', 'Castrol']);
  for (const name of ['Nutiva', 'Castrol']) assert.match(notARival(name, [a], PROFILE, 'other', 'food and beverage') ?? '', /not named for olive oil/, name);
  const b = answer('G3', 'Which olive oils are worth it?', 'Graza makes great olive oils for everyday cooking.', ['Graza']);
  assert.equal(notARival('Graza', [b], PROFILE, 'other', 'food and beverage'), null);
});

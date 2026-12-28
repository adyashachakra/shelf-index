// The Our Place audit fixes (Adyasha Chakra, 26 Dec 2026): one check for each of the nine points she raised, run on
// the real report that prompted them (tests/fixtures/ourplace-d05b41cd.json, see its README) and on small made-up
// profiles (TEST DATA) so every rule holds for other brands too. No Gemini call, no search, no network.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  bestOfQuery,
  caseProblem,
  pickGeneric,
  planQuestions,
  productNameIn,
  productNamesOf,
  questionProblem,
  rangeConflict,
  rivalsToSearch,
  templateCandidates,
  tierOf,
  type QuestionContext,
} from '../lib/audit/brand-plan';
import { QUESTION_BANK } from '../lib/audit/questions';
import { COVERAGE_TEXT } from '../lib/categories';
import { listIsReason, listIsStrength, visibilityDiagnosis, voiceGapFix, type DiagnosisInput } from '../lib/report/diagnosis';
import {
  competitiveHeadline,
  listCheckLine,
  NOT_LIKE_FOR_LIKE,
  rivalCountProblems,
  rivalCountsOf,
  rivalReason,
  sentimentComparable,
  VOICE_GAP,
  voiceGap,
  voiceGapLine,
} from '../lib/report/pages';
import { forRender } from '../lib/report/render-ready';
import { sourceTally } from '../lib/report/sources';
import { shareOfVoice } from '../lib/report/visuals';
import type { BrandProfile, EvidenceItem, Metric, PerceptionDetail, Report } from '../lib/types';

const OUR_PLACE = (JSON.parse(readFileSync(new URL('./fixtures/ourplace-d05b41cd.json', import.meta.url), 'utf8')) as { report: Report }).report;
const PROFILE = OUR_PLACE.brandProfile as BrandProfile;
const ctx = (profile: BrandProfile | null, over: Partial<QuestionContext> = {}): QuestionContext => ({
  brand: 'Our Place',
  categoryId: 'cookware',
  categoryNoun: 'cookware',
  categoryPlural: 'cookware brands',
  profile,
  ...over,
});
const scored = (score: number): Metric => ({ status: 'scored', score, confidence: 'medium', confidenceReason: 'test' });

test('the fixture is the Our Place report the fixes were written about', () => {
  assert.equal(OUR_PLACE.id, 'd05b41cdbe9c51a5ef638ea4');
  assert.equal(OUR_PLACE.brand, 'Our Place');
  assert.equal(OUR_PLACE.version, 12);
});

// ---------- 1. the "best of" list: a reason only when the brand is missing from most list pages ----------

function listInput(naming: number, pages = 8): DiagnosisInput {
  const items: EvidenceItem[] = Array.from({ length: pages }, (_, i) => ({
    id: `L${i + 1}`,
    kind: 'list_source',
    url: `https://site${i}.example.com/best`,
    domain: `site${i}.example.com`,
    title: 'Best pans',
    text: i < naming ? 'Our Place and Caraway lead the list.' : 'Caraway and Le Creuset lead the list.',
    sourceUrl: `https://site${i}.example.com/best`,
  }));
  return {
    brand: 'Our Place',
    visibility: scored(30),
    questions: [],
    rows: [],
    lists: { query: 'best high-end pans 2026', searched: true, items },
    contentGap: { status: 'insufficient', reason: 'test' },
    checklist: [],
    sitePages: [],
    // One review so the diagnosis has a reason besides the list and is not left out.
    items: [{ id: 'R1', kind: 'review', url: 'https://r.example.net/a', domain: 'r.example.net', title: 'Review', text: 'Our Place review', sourceUrl: 'https://r.example.net/a' }],
  };
}

test('1. on 6 of 8 list pages the list is a strength, not a reason; on 3 of 8 it is a reason; 4 of 8 is neither', () => {
  const six = visibilityDiagnosis(listInput(6));
  assert.ok(six);
  assert.ok(!six.reasons.some((r) => r.id === 'best_of_lists'), '6 of 8 is not "few mentions"');
  assert.deepEqual(six.listCheck, { query: 'best high-end pans 2026', pages: 8, naming: 6 });
  const three = visibilityDiagnosis(listInput(3));
  assert.ok(three?.reasons.some((r) => r.id === 'best_of_lists'), '3 of 8: missing from most pages, so a possible reason');
  assert.ok(!visibilityDiagnosis(listInput(4))?.reasons.some((r) => r.id === 'best_of_lists'), 'half is not "most"');
  assert.equal(listIsReason({ pages: 8, naming: 3 }), true);
  assert.equal(listIsReason({ pages: 8, naming: 4 }), false);
  assert.equal(listIsStrength({ pages: 8, naming: 5 }), true);
  assert.equal(listIsStrength({ pages: 8, naming: 4 }), false);
});

test('1. the stored Our Place report: the contradicting reason is no longer shown, and 6 of 8 is stated as a strength', () => {
  assert.ok(OUR_PLACE.visibilityDiagnosis?.reasons.some((r) => r.id === 'best_of_lists'), 'the saved report holds the old reason');
  const shown = forRender(OUR_PLACE);
  assert.ok(!shown.visibilityDiagnosis?.reasons.some((r) => r.id === 'best_of_lists'), 'it is not shown');
  assert.ok(shown.visibilityDiagnosis!.reasons.length >= 1, 'the other reasons stay');
  assert.equal(listCheckLine(shown), `A strength: Our Place appears in 6 of the 8 "best of" pages found for 'best high-end always pans 2026'.`);
  for (const r of shown.visibilityDiagnosis!.reasons) assert.doesNotMatch(r.text, /few mentions/);
});

// ---------- 2. brand-specific questions: no product names or trademarks, normal capitalisation ----------

test('2. Our Place: Always Pan and Perfect Pot are read as product names; ovenware or knives are not', () => {
  const names = productNamesOf(PROFILE, 'cookware').map((n) => n.display);
  assert.ok(names.includes('Always Pans') || names.includes('Always Pan'));
  assert.ok(names.includes('Perfect Pots') || names.includes('Perfect Pot'));
  for (const generic of ['Ovenware', 'Knives', 'Dinnerware', 'Ovenware sets', 'Kitchen knives', 'Drinking glasses']) assert.ok(!names.includes(generic), `${generic} is a kind of product`);
});

test('2. the two questions the Our Place audit asked are refused, whatever their capitalisation', () => {
  const c = ctx(PROFILE);
  for (const q of ['What are the best high-end always Pans?', 'Are high-end perfect Pots worth the extra cost?', 'What are the best high-end always pans?', 'Is the Always Pan worth buying for a small kitchen?']) {
    assert.match(questionProblem(q, c, 'premium', []) ?? '', /product name/, q);
  }
  assert.equal(questionProblem('What are the best multi-functional pans for small kitchens?', c, 'premium', []), null, 'a question about the kind of product is fine');
});

test('2. the Our Place plan asks no question with a product name or odd capitals, and the templates use the kind of product', () => {
  const plan = planQuestions(QUESTION_BANK.cookware, ctx(PROFILE));
  const names = productNamesOf(PROFILE, 'cookware');
  for (const q of plan.questions) {
    assert.equal(productNameIn(q.text, names), null, q.text);
    assert.equal(caseProblem(q.text), null, q.text);
  }
  const templates = templateCandidates(ctx(PROFILE), 'premium').map((t) => t.text);
  assert.ok(templates.includes('What are the best high-end pans?'), templates.join(' | '));
  assert.ok(templates.includes('Are high-end pots worth the extra cost?'), templates.join(' | '));
  for (const t of templates) {
    assert.equal(productNameIn(t, names), null, t);
    assert.equal(caseProblem(t), null, t);
  }
  assert.equal(bestOfQuery(PROFILE, 'cookware', 'premium', 'cookware'), `best high-end pans ${new Date().getUTCFullYear()}`);
});

test('2. the same rule for other brands: a product name becomes its kind, a kind of product stays (TEST DATA)', () => {
  const skincare: BrandProfile = {
    ...PROFILE,
    description: 'A skincare brand known for its signature Resurrection Aromatique Hand Balm.',
    products: ['Resurrection Aromatique Hand Balm', 'Parsley Seed Anti-Oxidant Serum', 'Hand Wash'],
    heroProducts: ['Resurrection Aromatique Hand Balm', 'Hand Wash'],
    claims: [],
  };
  const names = productNamesOf(skincare, 'skincare');
  // Every product here is in title case, so case alone says nothing: only the one the description names is a name.
  assert.deepEqual(names.map((n) => n.generic), ['hand balm']);
  const t = templateCandidates({ ...ctx(skincare), brand: 'Aesop', categoryId: 'skincare', categoryNoun: 'skincare', categoryPlural: 'skincare brands' }, 'luxury').map((x) => x.text);
  assert.ok(t.includes('What is the best luxury hand balm?'), t.join(' | '));
  const cast: BrandProfile = { ...PROFILE, description: 'A cookware maker.', products: ['Dutch Ovens', 'Cast Iron Skillets'], heroProducts: ['Dutch Ovens'], claims: [] };
  assert.deepEqual(productNamesOf(cast, 'cookware'), [], 'kinds of product in title case are not names');
  assert.ok(templateCandidates(ctx(cast, { brand: 'Lodge' }), 'mass').map((x) => x.text).includes('What are the best affordable Dutch ovens?'));
  // Everyday describing words in title case are kinds of product, even beside a real name (review of 26 Dec 2026).
  const base = { ...PROFILE, description: 'A maker.', heroProducts: [], claims: [], strengths: [], criticisms: [], knownFor: [] };
  const pans: BrandProfile = { ...base, products: ['Grill Pan', 'Kitson Pan', 'Drinking glasses'] };
  assert.deepEqual(productNamesOf(pans, 'cookware').map((n) => n.display), ['Kitson Pan'], 'a short stem such as "kit" does not hide a name');
  const clothes: BrandProfile = { ...base, products: ['Running Shoes', 'Slim Fit Jeans', 'Gift cards'] };
  assert.deepEqual(productNamesOf(clothes, 'fashion'), []);
  assert.equal(questionProblem('What are the best running shoes for flat feet?', ctx(clothes, { brand: 'Stride', categoryId: 'fashion', categoryNoun: 'clothing', categoryPlural: 'clothing brands' }), 'premium', []), null);
  assert.deepEqual(productNamesOf({ ...base, products: ['Vitamin C Serum', 'Green Tea Toner', 'Lip balm'] }, 'skincare'), []);
});

test('2. capitalisation: names mid-question are refused; countries, holidays and abbreviations are not', () => {
  assert.match(caseProblem('What are the best high-end always Pans?') ?? '', /Pans/);
  assert.match(caseProblem('Which cookware is like Le Creuset but cheaper?') ?? '', /Le/);
  for (const ok of ['Which vitamin C serums are worth it?', 'What are the best T-shirts for summer?', 'Are A-line dresses flattering?', 'Which Greek yogurt brands are best?', 'Which brands make the best Dutch ovens?', "What is a good Mother's Day gift for a cook?", 'Which sunscreen with SPF 50 suits oily skin?', 'Are Japanese knives worth it?', 'What should I buy for Christmas?']) {
    assert.equal(caseProblem(ok), null, ok);
  }
});

// ---------- 3. a need in the profile's criticisms is in the brand's range ----------

test('3. "best nonstick pans" is not excluded: the profile criticises the non-stick coating', () => {
  assert.equal(rangeConflict('Which brands make the best nonstick pans?', PROFILE, 'cookware'), null);
  const { notAsked } = pickGeneric(QUESTION_BANK.cookware, ctx(PROFILE), tierOf(PROFILE.tier));
  assert.ok(!notAsked.some((n) => /nonstick/i.test(n.text) && /does not list/.test(n.reason)), JSON.stringify(notAsked));
  // The check still works: a profile that never mentions non-stick anywhere keeps the exclusion (TEST DATA).
  const bare: BrandProfile = { ...PROFILE, description: 'Cast iron cookware.', knownFor: ['cast iron'], products: ['Skillets'], heroProducts: ['Skillets'], strengths: ['Lasts for decades'], criticisms: ['Heavy to lift'], claims: [], buyingSituations: [] };
  assert.match(rangeConflict('Which brands make the best nonstick pans?', bare, 'cookware') ?? '', /does not list/);
  // Strengths and claims count too.
  assert.equal(rangeConflict('Which brands make the best nonstick pans?', { ...bare, strengths: ['A non-stick surface that releases eggs'] }, 'cookware'), null);
  assert.equal(rangeConflict('Which brands make the best nonstick pans?', { ...bare, claims: [{ text: 'It sells a non-stick pan.', type: 'product', polarity: 'neutral' }] }, 'cookware'), null);
});

// ---------- 4. rival sentiment: the rivals Gemini named most often first ----------

test('4. Our Place: sentiment goes to Caraway, All-Clad and Le Creuset, not to Staub and Great Jones (never named)', () => {
  const names = OUR_PLACE.competitors.rows.filter((r) => !r.isAuditedBrand).map((r) => r.name);
  assert.deepEqual(names, ['Caraway', 'Staub', 'Great Jones', 'Le Creuset', 'All-Clad'], 'the plan order of the saved report');
  assert.deepEqual(rivalsToSearch(names, OUR_PLACE.answers), ['Caraway', 'All-Clad', 'Le Creuset']);
  // With fewer named rivals than places, the plan's order fills the rest.
  assert.deepEqual(rivalsToSearch(['Staub', 'Great Jones', 'Caraway'], OUR_PLACE.answers), ['Caraway', 'Staub', 'Great Jones']);
});

// ---------- 5. like with like: liking is never ranked across different kinds of source ----------

test('5. the stored Our Place report: its sentiment also reads YouTube, so liking is not ranked against rivals', () => {
  assert.equal(sentimentComparable(OUR_PLACE), false);
  const headline = competitiveHeadline(forRender(OUR_PLACE));
  assert.ok(headline.startsWith(NOT_LIKE_FOR_LIKE), headline);
  assert.doesNotMatch(headline, /least liked|best liked|most liked/i);
});

test('5. format 13: every sentiment score in the table comes from review pages, so liking is ranked', () => {
  const r13: Report = { ...OUR_PLACE, version: 13, competitors: { ...OUR_PLACE.competitors, sentimentBasis: 'review_pages' } };
  assert.equal(sentimentComparable(r13), true);
  assert.doesNotMatch(competitiveHeadline(r13), new RegExp(NOT_LIKE_FOR_LIKE));
  // An older report whose counted opinions were all from review pages compares like with like as well.
  const reviewsOnly: Report = { ...OUR_PLACE, perception: { ...OUR_PLACE.perception, detail: { ...OUR_PLACE.perception.detail, sample: { ...OUR_PLACE.perception.detail.sample, counted: { discussions: 0, reviews: 9, videos: 0, comments: 0 } } } } };
  assert.equal(sentimentComparable(reviewsOnly), true);
});

// ---------- 6. one count for each rival, everywhere ----------

test('6. All-Clad: named in 5 counted answers (recommended in 4) in the table, the reason and the share of voice', () => {
  const allClad = OUR_PLACE.competitors.rows.find((r) => r.name === 'All-Clad')!;
  assert.equal(allClad.reason, 'Named by Gemini in 2 of the brand-specific answers (4 answers in all); tier not checked', 'the saved, disagreeing reason');
  const c = rivalCountsOf(OUR_PLACE, 'All-Clad');
  assert.deepEqual(c, { named: 5, recommended: 4, counted: 8, specific: 3 });
  assert.equal(allClad.appearances, 5);
  assert.equal(shareOfVoice(OUR_PLACE).rows.find((r) => r.brand === 'All-Clad')?.mentions, 4);
  assert.equal(rivalReason(allClad.reason, OUR_PLACE, 'All-Clad'), 'Named by Gemini in the brand-specific answers; tier not checked; named in 5 of 8 counted Gemini answers (recommended in 4), 3 of them brand-specific');
  const caraway = OUR_PLACE.competitors.rows.find((r) => r.name === 'Caraway')!;
  assert.equal(rivalReason(caraway.reason, OUR_PLACE, 'Caraway'), "Direct rival in Gemini's profile: premium, ceramic cookware sets and bakeware sets; named in 5 of 8 counted Gemini answers, 3 of them brand-specific");
  const staub = OUR_PLACE.competitors.rows.find((r) => r.name === 'Staub')!;
  assert.equal(rivalReason(staub.reason, OUR_PLACE, 'Staub'), "Direct rival in Gemini's profile: premium, cast iron dutch ovens and braisers; not named in this audit's counted Gemini answers");
});

test('6. a rival named only in answers left out of the count says so, never "Named by Gemini ...; not named"', () => {
  const left = new Set(['q1', 'q2', 'q5', 'q7', 'q8']);
  const r: Report = { ...OUR_PLACE, visibility: { ...OUR_PLACE.visibility, detail: { ...OUR_PLACE.visibility.detail, rows: OUR_PLACE.visibility.detail.rows.map((x) => (left.has(x.questionId) ? { ...x, state: 'excluded' as const } : x)) } } };
  const allClad = OUR_PLACE.competitors.rows.find((x) => x.name === 'All-Clad')!;
  assert.equal(rivalReason(allClad.reason, r, 'All-Clad'), 'Named by Gemini in the brand-specific answers; tier not checked; named only in answers this audit did not count');
});

test('6. the count check passes on the Our Place report and catches a count that disagrees', () => {
  assert.deepEqual(rivalCountProblems(OUR_PLACE), []);
  const broken: Report = { ...OUR_PLACE, competitors: { ...OUR_PLACE.competitors, rows: OUR_PLACE.competitors.rows.map((r) => (r.name === 'All-Clad' ? { ...r, appearances: 4 } : r)) } };
  assert.deepEqual(rivalCountProblems(broken), ['All-Clad: the table says named in 4, the answers say 5']);
});

// ---------- 7. the home page says how questions work now ----------

test('7. the category notes no longer say every brand gets the same eight questions or that scores compare across brands', () => {
  for (const [kind, t] of Object.entries(COVERAGE_TEXT)) {
    assert.doesNotMatch(t.detail, /same eight|scores compare across brands|asked the same questions/i, kind);
    assert.doesNotMatch(t.detail, /—/, `${kind}: no em dash`);
  }
  assert.match(COVERAGE_TEXT.fixed.detail, /three from a curated set/);
  assert.match(COVERAGE_TEXT.fixed.detail, /five built from Gemini's profile of the brand/);
  assert.match(COVERAGE_TEXT.fixed.detail, /do not compare directly/);
});

// ---------- 8. publications against customers ----------

test('8. Our Place: publications 79 against customers 19 is said on the summary', () => {
  assert.equal(OUR_PLACE.perception.detail.voiceScores.publication, 79);
  assert.equal(OUR_PLACE.perception.detail.voiceScores.customer, 19);
  assert.equal(voiceGapLine(OUR_PLACE), 'Publications and customers disagree strongly: publications score Our Place 79 and customers 19, 60 points apart.');
  const close: Report = { ...OUR_PLACE, perception: { ...OUR_PLACE.perception, detail: { ...OUR_PLACE.perception.detail, voiceScores: { customer: 60, creator: null, publication: 60 + VOICE_GAP - 1 } } } };
  assert.equal(voiceGapLine(close), null, 'a gap under 30 points is not called strong');
  const oneVoice: Report = { ...OUR_PLACE, perception: { ...OUR_PLACE.perception, detail: { ...OUR_PLACE.perception.detail, voiceScores: { customer: 19, creator: null, publication: null } } } };
  assert.equal(voiceGapLine(oneVoice), null, 'a voice without a score is not compared');
});

const review = (id: string, site: string): EvidenceItem => ({ id, kind: 'review', url: `https://${site}/a`, domain: site, title: `Review ${id}`, text: 'Our Place review', sourceUrl: `https://${site}/a` });
const comment = (id: string, video: string): EvidenceItem => ({ id, kind: 'youtube_comment', url: `https://www.youtube.com/watch?v=${video}&lc=${id}`, domain: 'youtube.com', title: 'Comment', text: 'eggs stick', sourceUrl: `https://www.youtube.com/watch?v=${video}` });

test('8. the gap becomes a fix only when two independent sources back it, citing both voices (TEST DATA)', () => {
  const detail = (customer: string[], publication: string[]): PerceptionDetail => ({ ...OUR_PLACE.perception.detail, voiceIds: { customer, creator: [], publication } });
  const items = [review('R1', 'a.example.com'), review('R2', 'b.example.com'), comment('C1', 'vid1'), comment('C2', 'vid1')];
  const fix = voiceGapFix('Our Place', detail(['C1', 'C2'], ['R1', 'R2']), items);
  assert.ok(fix);
  assert.deepEqual(fix.evidenceIds, ['C1', 'C2', 'R1', 'R2']);
  assert.equal(fix.finding, 'Perception');
  assert.match(fix.action, /customers rate Our Place far lower than publications/);
  assert.match(fix.why, /publications score Our Place 79 and customers 19, 60 points apart/);
  assert.doesNotMatch(`${fix.action} ${fix.why} ${fix.expectedImpact}`, /\bbecause\b|\bcaused?\b|\bdue to\b|sales|revenue|conversion/i);
  assert.match(fix.expectedImpact, /^If /);
  // Two comments under one video are one source: with nothing else, no fix.
  assert.equal(voiceGapFix('Our Place', detail(['C1', 'C2'], []), items), null, 'one side has no opinion');
  const oneSource = [comment('C1', 'vid1'), { ...comment('C2', 'vid1'), id: 'C3' }];
  assert.equal(voiceGapFix('Our Place', detail(['C1'], ['C3']), oneSource), null, 'one source in all');
  // No strong gap, no fix.
  const near: PerceptionDetail = { ...detail(['C1'], ['R1']), voiceScores: { customer: 50, creator: null, publication: 60 } };
  assert.equal(voiceGapFix('Our Place', near, items), null);
  assert.equal(voiceGap(near), null);
});

// ---------- 9. comments under one video are one source ----------

test('9. "Food sticking to pans": its two YouTube comments are under two different videos, so two sources is right', () => {
  const theme = OUR_PLACE.perception.complaints.find((t) => t.label === 'Food sticking to pans')!;
  assert.deepEqual(theme.evidenceIds, ['C10', 'C26']);
  const [c10, c26] = theme.evidenceIds.map((id) => OUR_PLACE.evidence.find((e) => e.id === id)!);
  assert.notEqual(c10.sourceUrl, c26.sourceUrl, 'different videos');
  assert.equal(sourceTally(theme.evidenceIds, OUR_PLACE.evidence).sources, 2);
  assert.equal(theme.sourceCount, 2);
  // Had they been under the same video, they would count once (C10 and C12 are, in "Degrading non-stick performance").
  assert.equal(sourceTally(['C10', 'C12'], OUR_PLACE.evidence).sources, 1);
  assert.equal(sourceTally(['C1', 'C7'], OUR_PLACE.evidence).sources, 1, 'two comments under the Jon Kung video');
});

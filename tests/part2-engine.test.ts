// Part 2 (format 12), the engine's second half: the AI visibility diagnosis, the two-source rule for fixes, the honest
// line for a short fix list, the code-written list fix, and the question and competitor rules they rest on.
// Pure functions and simulated data only: no network, no Gemini request, no live audit.
import assert from 'node:assert/strict';
import test from 'node:test';
import { planCompetitors, planQuestions, sameQuestion } from '../lib/audit/brand-plan';
import { QUESTION_BANK } from '../lib/audit/questions';
import { listText } from '../lib/audit/stages/competitors';
import { listCoverageFix, restsOnTwoSources } from '../lib/audit/stages/synthesis';
import { fewFixesNote, listNamesBrand, visibilityDiagnosis, type DiagnosisInput } from '../lib/report/diagnosis';
import type { BrandProfile, CategoryQuestion, ChecklistItem, EvidenceItem, GeminiAnswer, Metric, VisibilityRow } from '../lib/types';

const scored = (score: number): Metric => ({ status: 'scored', score, confidence: 'medium', confidenceReason: '' });

function item(id: string, kind: EvidenceItem['kind'], url: string, extra: Partial<EvidenceItem> = {}): EvidenceItem {
  const domain = new URL(url).hostname.replace(/^www\./, '');
  return { id, kind, url, domain, title: id, text: 'text', sourceUrl: url, ...extra };
}

const listPage = (id: string, url: string, text: string) => item(id, 'list_source', url, { title: `List ${id}`, text });

const questions: CategoryQuestion[] = [
  { id: 'q1', intent: 'best overall', text: 'Generic one?', kind: 'generic' },
  { id: 'q2', intent: 'value', text: 'Generic two?', kind: 'generic' },
  { id: 'q3', intent: 'need', text: 'Generic three?', kind: 'generic' },
  { id: 'q4', intent: 'discovery', text: 'Specific one?', kind: 'brand_specific' },
  { id: 'q5', intent: 'comparison', text: 'Specific two?', kind: 'brand_specific' },
];

function row(n: number, named: boolean, state: VisibilityRow['state'] = 'counted'): VisibilityRow {
  return {
    answerId: `G${n}`,
    questionId: `q${n}`,
    question: `Question ${n}`,
    intent: 'x',
    state,
    placement: named ? { kind: 'recommended', position: 1 } : { kind: 'absent' },
    topBrands: [],
  };
}

const siteCheck = (id: string, level: ChecklistItem['level'], extra: Partial<ChecklistItem> = {}): ChecklistItem => ({ id, source: 'site_question', text: id, level, ...extra });

function input(extra: Partial<DiagnosisInput> = {}): DiagnosisInput {
  return {
    brand: 'Glowwell',
    visibility: scored(20),
    questions,
    rows: [row(1, false), row(2, false), row(3, true), row(4, true), row(5, true)],
    lists: {
      query: 'best gentle cleansers 2026',
      searched: true,
      items: [
        listPage('L1', 'https://a.example.com/best', 'Alba Dermics and Mirelle lead.'),
        listPage('L2', 'https://b.example.com/best', 'Glowwell and Alba Dermics are both good.'),
        listPage('L3', 'https://b.example.com/more', 'Verano Labs wins.'),
      ],
    },
    contentGap: scored(60),
    checklist: [siteCheck('s1', 'clear', { url: 'https://glowwell.com/faq' }), siteCheck('s2', 'none'), siteCheck('s3', 'partial', { url: 'https://glowwell.com/p' }), siteCheck('s4', 'none', { unanswered: true }), siteCheck('c1', 'none', { source: 'customer_concern' })],
    sitePages: [
      { id: 'S1', url: 'https://glowwell.com/' },
      { id: 'S2', url: 'https://glowwell.com/faq' },
      { id: 'S3', url: 'https://glowwell.com/p' },
    ],
    items: [
      item('D1', 'discussion', 'https://www.reddit.com/r/x/comments/1/'),
      item('D2', 'discussion', 'https://www.reddit.com/r/x/comments/1/'),
      item('R1', 'review', 'https://reviews.example.net/glowwell'),
      item('X1', 'competitor_source', 'https://comp.example.org/a', { competitor: 'Alba Dermics' }),
    ],
    ...extra,
  };
}

// ---------- the diagnosis ----------

test('diagnosis: every reason is a hypothesis citing evidence from this audit, in a fixed order', () => {
  const d = visibilityDiagnosis(input());
  assert.ok(d);
  assert.deepEqual(d.reasons.map((r) => r.id), ['best_of_lists', 'site_answers', 'few_reviews', 'question_fit']);
  for (const r of d.reasons) {
    assert.ok(r.evidenceIds.length > 0, `${r.id} cites evidence`);
    assert.match(r.text, /\bmay\b|possible/, `${r.id} is worded as a hypothesis`);
    assert.doesNotMatch(r.text, /\bbecause\b|\bcauses?\b|\bdue to\b/i, `${r.id} states no cause as fact`);
  }
});

test('diagnosis: the "best of" list check counts the list pages that name the brand', () => {
  const d = visibilityDiagnosis(input());
  assert.deepEqual(d?.listCheck, { query: 'best gentle cleansers 2026', pages: 3, naming: 1 });
  const lists = d?.reasons.find((r) => r.id === 'best_of_lists');
  assert.ok(lists?.text.startsWith(`Glowwell appears in 1 of the 3 "best of" pages found for 'best gentle cleansers 2026'.`));
  assert.deepEqual(lists?.evidenceIds, ['L1', 'L2', 'L3']);
  assert.equal(listNamesBrand({ title: 'x', text: 'Glowwell is here' }, 'Glowwell'), true);
  assert.equal(listNamesBrand({ title: 'x', text: 'Not here' }, 'Glowwell'), false);
});

test('diagnosis: the list reason needs a search that ran and read 3 or more pages', () => {
  const two = input();
  two.lists = { ...two.lists!, items: two.lists!.items.slice(0, 2) };
  assert.ok(!visibilityDiagnosis(two)?.reasons.some((r) => r.id === 'best_of_lists'));
  assert.equal(visibilityDiagnosis(two)?.listCheck, undefined);
  const failed = input();
  failed.lists = { ...failed.lists!, searched: false };
  assert.ok(!visibilityDiagnosis(failed)?.reasons.some((r) => r.id === 'best_of_lists'));
  assert.ok(!visibilityDiagnosis(input({ lists: undefined }))?.reasons.some((r) => r.id === 'best_of_lists'));
});

test('diagnosis: site answers count the same questions as pages 7 and 8, and cite site pages', () => {
  const site = visibilityDiagnosis(input())?.reasons.find((r) => r.id === 'site_answers');
  // Every checklist question counts, as on pages 7 and 8 (18 Dec 2026): s1 clear and s3 partial answer or touch on 2
  // of the 5 (s1, s2, s3, s4 and the customer concern c1).
  assert.ok(site?.text.startsWith("The brand's own pages answer or touch on 2 of 5 questions a shopper may ask."), site?.text);
  assert.deepEqual(site?.evidenceIds.slice(0, 2), ['S2', 'S3'], 'the pages that answer come first');
  assert.ok(!visibilityDiagnosis(input({ contentGap: { status: 'insufficient', reason: 'x' } }))?.reasons.some((r) => r.id === 'site_answers'), 'not when the content gap is unscored');
  assert.ok(!visibilityDiagnosis(input({ checklist: [siteCheck('s1', 'clear'), siteCheck('s2', 'partial')] }))?.reasons.some((r) => r.id === 'site_answers'), 'not when every question is answered');
  assert.ok(!visibilityDiagnosis(input({ sitePages: [] }))?.reasons.some((r) => r.id === 'site_answers'), 'not without site pages to cite');
});

test('diagnosis: few reviews counts independent customer and reviewer sources and discussion threads', () => {
  const few = visibilityDiagnosis(input())?.reasons.find((r) => r.id === 'few_reviews');
  // D1 and D2 are one Reddit thread; R1 is another site; the competitor item is not audience evidence.
  assert.equal(few?.text.startsWith('This audit found 2 independent customer or reviewer sources and 1 customer discussion thread about Glowwell.'), true);
  assert.ok(!few?.evidenceIds.includes('X1'));
  // 8 independent sources including a discussion: not offered.
  const many = Array.from({ length: 7 }, (_, i) => item(`R${i + 1}`, 'review', `https://site${i}.example.com/r`));
  const enough = visibilityDiagnosis(input({ items: [item('D1', 'discussion', 'https://www.reddit.com/r/x/comments/1/'), ...many] }));
  assert.ok(!enough?.reasons.some((r) => r.id === 'few_reviews'));
  // Many sources but no discussion threads at all: offered, and at most 8 items are cited.
  const noThreads = Array.from({ length: 12 }, (_, i) => item(`R${i + 1}`, 'review', `https://site${i}.example.com/r`));
  const reason = visibilityDiagnosis(input({ items: noThreads }))?.reasons.find((r) => r.id === 'few_reviews');
  assert.match(reason?.text ?? '', /12 independent customer or reviewer sources about Glowwell but no customer discussion threads/);
  assert.doesNotMatch(reason?.text ?? '', /little independent coverage/, 'never "little coverage" on 8 or more sources');
  assert.equal(reason?.evidenceIds.length, 8);
  // No audience evidence at all: nothing to cite, so no reason.
  assert.ok(!visibilityDiagnosis(input({ items: [] }))?.reasons.some((r) => r.id === 'few_reviews'));
});

test('diagnosis: question fit is shown only when it adds information, side by side, never combined', () => {
  const fit = visibilityDiagnosis(input())?.reasons.find((r) => r.id === 'question_fit');
  assert.ok(fit?.text.startsWith('Gemini named Glowwell in 1 of 3 generic questions and 2 of 2 brand-specific questions.'));
  assert.deepEqual(fit?.evidenceIds, ['G1', 'G2', 'G3', 'G4', 'G5']);
  // Generic does better than brand-specific: the split adds nothing to the diagnosis.
  const generic = visibilityDiagnosis(input({ rows: [row(1, true), row(2, true), row(3, true), row(4, false), row(5, false)] }));
  assert.ok(!generic?.reasons.some((r) => r.id === 'question_fit'));
  // Named nowhere: shown.
  const none = visibilityDiagnosis(input({ visibility: scored(0), rows: [row(1, false), row(2, false), row(3, false), row(4, false), row(5, false)] }));
  assert.match(none?.reasons.find((r) => r.id === 'question_fit')?.text ?? '', /0 of 3 generic questions and 0 of 2 brand-specific/);
  // Without brand-specific questions there is no split.
  const old = visibilityDiagnosis(input({ questions: questions.map((q) => ({ ...q, kind: undefined })) }));
  assert.ok(!old?.reasons.some((r) => r.id === 'question_fit'));
  // Only counted answers are counted.
  const excluded = visibilityDiagnosis(input({ rows: [row(1, false), row(2, false, 'excluded'), row(3, true), row(4, true), row(5, true, 'no_answer')] }));
  assert.match(excluded?.reasons.find((r) => r.id === 'question_fit')?.text ?? '', /1 of 2 generic questions and 1 of 1 brand-specific/);
});

test('diagnosis: left out when the brand is named in most counted answers, or when nothing qualifies', () => {
  assert.equal(visibilityDiagnosis(input({ visibility: scored(50) })), null);
  assert.equal(visibilityDiagnosis(input({ visibility: scored(72) })), null);
  assert.ok(visibilityDiagnosis(input({ visibility: scored(49) })));
  const nothing = input({
    lists: undefined,
    contentGap: { status: 'insufficient', reason: 'x' },
    items: [],
    rows: [row(1, true), row(2, true), row(3, true), row(4, false), row(5, false)],
  });
  assert.equal(visibilityDiagnosis(nothing), null);
});

// ---------- fixes ----------

const sourceItems: EvidenceItem[] = [
  item('D1', 'discussion', 'https://www.reddit.com/r/x/comments/1/'),
  item('D2', 'discussion', 'https://www.reddit.com/r/x/comments/1/'),
  item('R1', 'review', 'https://reviews.example.net/a'),
  item('R2', 'review', 'https://reviews.example.net/b'),
  // Pages of the brand's own site share one address in fixSourceItems, so together they are one source.
  item('S1', 'site_page', 'https://glowwell.com/'),
  item('S2', 'site_page', 'https://glowwell.com/'),
];

test('fixes: a fix must rest on two or more independent sources; Gemini answers and the brand site count as they should', () => {
  assert.equal(restsOnTwoSources(['D1', 'R1'], sourceItems), true, 'a Reddit thread and a review site');
  assert.equal(restsOnTwoSources(['D1', 'S1'], sourceItems), true, "a Reddit thread and the brand's own site");
  assert.equal(restsOnTwoSources(['D1', 'D2'], sourceItems), false, 'two comments in one thread are one source');
  assert.equal(restsOnTwoSources(['R1', 'R2'], sourceItems), false, 'two pages of one site are one source');
  assert.equal(restsOnTwoSources(['S1', 'S2'], sourceItems), false, "the brand's own pages count as one source");
  assert.equal(restsOnTwoSources(['G1', 'GP', 'D1'], sourceItems), false, 'Gemini answers do not count');
});

test('fixes: the honest line when fewer than 3 rest on two or more independent sources', () => {
  assert.equal(fewFixesNote(0), 'No recommendation rests on two or more independent sources in this audit, so none is shown.');
  assert.equal(fewFixesNote(1), 'Only 1 recommendation rests on two or more independent sources in this audit, so only that one is shown. None is padded.');
  assert.equal(fewFixesNote(2), 'Only 2 recommendations rest on two or more independent sources in this audit, so only those are shown. None is padded.');
});

test('fixes: the code-written list fix needs the list reason and list pages from 2 or more sites', () => {
  const data = input();
  const diagnosis = visibilityDiagnosis(data);
  const fix = listCoverageFix('Glowwell', diagnosis, data.lists);
  assert.ok(fix);
  assert.equal(fix.action, "Seek coverage in the third-party lists that show up for 'best gentle cleansers 2026': Glowwell appears in 1 of the 3 pages found.");
  assert.deepEqual([fix.finding, fix.effort, fix.evidenceIds], ['AI visibility', 'Medium', ['L1', 'L2', 'L3']]);
  assert.equal(fix.where, 'Third-party publications and retailers that publish "best of" lists');
  assert.equal(fix.metric, 'How many of the "best of" pages found name the brand');
  assert.equal(fix.nextAuditCheck, 'The next audit repeats the same list search and counts the pages that name the brand.');
  assert.equal(fix.expectedImpact, 'If more of these lists name the brand, Gemini may name it more often in a later audit.');
  // One site only: no fix.
  const oneSite = input();
  oneSite.lists = { ...oneSite.lists!, items: oneSite.lists!.items.map((p, i) => ({ ...p, url: `https://a.example.com/${i}`, domain: 'a.example.com' })) };
  assert.equal(listCoverageFix('Glowwell', visibilityDiagnosis(oneSite), oneSite.lists), null);
  // No list reason (every page names the brand): no fix.
  const all = input();
  all.lists = { ...all.lists!, items: all.lists!.items.map((p) => ({ ...p, text: 'Glowwell again' })) };
  assert.equal(listCoverageFix('Glowwell', visibilityDiagnosis(all), all.lists), null);
});

// ---------- the question and competitor rules the diagnosis reads ----------

test('questions: a gift question is not a repeat of the broad question, but a real repeat is caught', () => {
  assert.equal(sameQuestion('What are the best skincare brands right now?', "What's a good luxury skincare gift?", 'skincare'), false);
  assert.equal(sameQuestion('Which luxury skincare brands are worth the money?', "What's a good luxury skincare gift?", 'skincare'), false, 'a gift is not the same as worth the money');
  assert.equal(sameQuestion('What skincare brands are best for sensitive skin?', 'Which skincare is best for sensitive skin?', 'skincare'), true);
  assert.equal(sameQuestion('What are the best skincare brands right now?', 'What are the best skincare brands right now?', 'skincare'), true);
});

function profile(extra: Partial<BrandProfile>): BrandProfile {
  return {
    recognized: true,
    description: 'A brand.',
    knownFor: [],
    products: [],
    pricePositioning: 'premium',
    officialDomain: '',
    strengths: [],
    criticisms: [],
    claims: [],
    ...extra,
  };
}

test('questions: 3 generic and 5 brand-specific, none naming a brand, none outside the tier', () => {
  const premium = profile({
    tier: 'premium',
    knownFor: ['Botanical skin care', 'Herbal scents'],
    products: ['Hand washes', 'Body balms', 'Cleansers'],
    heroProducts: ['Hand washes', 'Body balms', 'Cleansers'],
    sisterBrands: ['CeraVe'],
    proposedQuestions: [
      { text: 'What are the best high-end hand washes?', moment: 'discovery' },
      { text: 'Is CeraVe or a luxury hand wash better?', moment: 'comparison' },
      { text: 'What is the cheapest body balm that works?', moment: 'comparison' },
      { text: "What's a good luxury skincare gift?", moment: 'ready_to_buy' },
    ],
  });
  const plan = planQuestions(QUESTION_BANK.skincare, { brand: 'Aesop', categoryId: 'skincare', categoryNoun: 'skincare', categoryPlural: 'skincare products', profile: premium });
  assert.equal(plan.questions.filter((q) => q.kind === 'generic').length, 3);
  assert.equal(plan.questions.filter((q) => q.kind === 'brand_specific').length, 5);
  assert.deepEqual(plan.questions.map((q) => q.id), ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8']);
  for (const q of plan.questions) {
    assert.ok(q.reason && q.reason.length > 0, 'each question says why it was chosen');
    assert.doesNotMatch(q.text, /aesop|cerave/i, 'no brand is named');
    assert.doesNotMatch(q.text, /affordable|\bcheap\b|cheapest|budget|drugstore/i, 'a premium brand never gets the budget question (a comparison may weigh it against cheaper ones)');
  }
  assert.ok(plan.rejected.some((r) => r.text.includes('CeraVe') && r.reason === 'names CeraVe'));
  assert.ok(plan.rejected.some((r) => r.text.includes('cheapest') && r.reason.includes('outside the premium tier')));
  assert.ok(plan.questions.some((q) => q.text === "What's a good luxury skincare gift?"), 'the gift question is kept: it does not repeat the broad question');
  assert.ok(plan.notAsked.some((n) => n.text.includes('affordable')), 'the budget bank question is listed as not asked, with its reason');

  const mass = profile({ tier: 'mass', pricePositioning: 'mass', knownFor: ['Gentle care'], products: ['Cleansers', 'Lotions'], heroProducts: ['Cleansers', 'Lotions'] });
  const massPlan = planQuestions(QUESTION_BANK.skincare, { brand: 'Cetaphil', categoryId: 'skincare', categoryNoun: 'skincare', categoryPlural: 'skincare products', profile: mass });
  for (const q of massPlan.questions) assert.doesNotMatch(q.text, /luxury|high-end|designer/i, 'a mass brand never gets the luxury question');
});

function answer(n: number, questionId: string, text: string, brands: string[]): GeminiAnswer {
  return { id: `G${n}`, questionId, question: `Question ${n}`, status: 'answered', answer: text, recommendations: brands.map((brand) => ({ brand, why: '' })) } as GeminiAnswer;
}

test('competitors: a brand listed but not in the answer text is never a rival; distant tiers and sister brands are not chosen', () => {
  const p = profile({
    tier: 'premium',
    parentCompany: "L'Oreal",
    sisterBrands: ['CeraVe'],
    directRivals: [
      { name: 'Le Labo', tier: 'premium', parent: 'Estee Lauder', heroProducts: ['Hand washes'] },
      { name: 'Byredo', tier: 'luxury', parent: 'Puig', heroProducts: ['Body care'] },
      { name: 'Drugstore Co', tier: 'mass', parent: '', heroProducts: ['Soap'] },
    ],
  });
  const qs: CategoryQuestion[] = [
    { id: 'q1', intent: 'x', text: 'x?', kind: 'generic' },
    { id: 'q4', intent: 'x', text: 'y?', kind: 'brand_specific' },
    { id: 'q5', intent: 'x', text: 'z?', kind: 'brand_specific' },
  ];
  // Diptyque has no tier in the profile, so it needs two brand-specific answers to be chosen (UNKNOWN_TIER_MIN_ANSWERS).
  const answers = [
    answer(1, 'q4', 'Try Diptyque, CeraVe or Le Labo.', ['Diptyque', 'CeraVe', 'Le Labo', 'Phantom Brand']),
    answer(2, 'q5', 'Diptyque is a good pick.', ['Diptyque']),
  ];
  const plan = planCompetitors({ brand: 'Aesop', profile: p, questions: qs, answers });
  assert.ok(plan);
  const names = plan.chosen.map((c) => c.name);
  assert.ok(!names.includes('Phantom Brand'), 'listed but not in the answer text: nothing invented');
  assert.ok(!names.includes('CeraVe'), 'a sister brand is flagged, not ranked');
  assert.ok(!names.includes('Drugstore Co'), 'two tiers away is not chosen');
  assert.ok(plan.notChosen.some((n) => n.name === 'Drugstore Co' && n.reason.includes('more than one step')));
  assert.deepEqual(names.slice(0, 2), ['Le Labo', 'Byredo'], 'direct rivals first');
  assert.ok(names.includes('Diptyque'), 'a brand Gemini named for a brand-specific question is an indirect rival');
  for (const c of plan.chosen) assert.ok(c.reason.length > 0);
  assert.ok(plan.sisters.includes('CeraVe'));
});

// Engine review (17 Dec 2026).
test('review: the list check reads the full page, and a mention past the clip is kept as an excerpt', () => {
  const long = `${'Plain filler text about cleansers. '.repeat(200)}Our tenth pick is Glowwell, a gentle oat cleanser.`;
  const text = listText(long, 'Glowwell');
  assert.ok(text.length < long.length, 'still clipped');
  assert.ok(listNamesBrand({ title: 'Best cleansers', text }, 'Glowwell'), 'the mention below the snippet still counts');
  assert.equal(listText('short page, no brand', 'Glowwell'), 'short page, no brand');
});

test('review: the list fix needs the brand missing on 2 or more sites and from most pages', () => {
  const data = input();
  // Two of three pages name the brand: it is on most lists, so no "seek coverage" fix.
  data.lists = { ...data.lists!, items: data.lists!.items.map((p, i) => (i === 0 ? { ...p, text: 'Glowwell leads.' } : p)) };
  assert.equal(listCoverageFix('Glowwell', visibilityDiagnosis(data), data.lists), null);
  // www. and the bare host are the same site.
  const same = input();
  same.lists = { ...same.lists!, items: [
    listPage('L1', 'https://www.a.example.com/best', 'Alba Dermics leads.'),
    listPage('L2', 'https://a.example.com/more', 'Mirelle leads.'),
    listPage('L3', 'https://b.example.com/best', 'Glowwell is good.'),
  ] };
  assert.equal(listCoverageFix('Glowwell', visibilityDiagnosis(same), same.lists), null);
});

test('review: no diagnosis when visibility was not measured, because every reason assumes it is low', () => {
  assert.equal(visibilityDiagnosis(input({ visibility: { status: 'insufficient', reason: 'x' } as Metric })), null);
});

// Adyasha Chakra, 18 Dec 2026: a mirror site and the same article on two sites count once.
test('mirror sites: the Independent and its brightsites mirror are one source; the same long title on two sites is one source', async () => {
  const { tallyItems, siteOf } = await import('../lib/report/sources');
  const page = (id: string, url: string, title: string) => ({ id, kind: 'review', url, domain: new URL(url).hostname, title, text: 'x', sourceUrl: url }) as EvidenceItem;
  assert.equal(siteOf('https://indy-web-prod.brightsites.co.uk/life/aesop-review'), 'the-independent.com');
  assert.equal(tallyItems([page('R1', 'https://www.the-independent.com/a', 'Short'), page('R2', 'https://indy-web-prod.brightsites.co.uk/b', 'Other')]).sources, 1, 'known mirror host');
  const title = 'The best luxury hand washes we tested this year';
  assert.equal(tallyItems([page('R1', 'https://a.example.com/x', title), page('R2', 'https://b.example.org/y', title)]).sources, 1, 'same article, two sites');
  assert.equal(tallyItems([page('R1', 'https://a.example.com/x', 'Aesop review'), page('R2', 'https://b.example.org/y', 'Aesop review')]).sources, 2, 'a short title is not enough to call two pages one article');
});

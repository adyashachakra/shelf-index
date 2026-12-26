// Part 2 brand-specific plan (lib/audit/brand-plan.ts), tested with simulated profiles and answers only
// (tests/fixtures/part2-profiles.ts, TEST DATA). No Gemini call, no search, no network, no storage.
import assert from 'node:assert/strict';
import { CATEGORIES } from '../lib/categories';
import test from 'node:test';
import {
  categoryDrift,
  sisterBrandsOf,
  BRAND_SPECIFIC_QUESTIONS,
  GENERIC_QUESTIONS,
  languageProblem,
  leadingProblem,
  MAX_RIVALS,
  MIN_DIRECT_RIVALS,
  namesInProfile,
  pickGeneric,
  planCompetitors,
  planQuestions,
  questionProblem,
  rangeConflict,
  sameQuestion,
  siteQuestionsFor,
  subredditsFor,
  templateCandidates,
  tierConflict,
  tierDistance,
  tierOf,
  visibilitySplit,
  type QuestionContext,
} from '../lib/audit/brand-plan';
import { QUESTION_BANK } from '../lib/audit/questions';
import { mentionsBrand } from '../lib/evidence/brand-match';
import type { BrandProfile, PriceTierName } from '../lib/types';
import { AESOP, CETAPHIL, COS, simulatedAnswers, TEST_BRANDS, type TestBrand } from './fixtures/part2-profiles';

const bankFor = (t: TestBrand) => QUESTION_BANK[t.categoryId as Exclude<typeof t.categoryId, 'other'>];
const ctxFor = (t: TestBrand, profile: BrandProfile | null = t.profile): QuestionContext => ({
  brand: t.brand,
  categoryId: t.categoryId,
  categoryNoun: t.categoryNoun,
  categoryPlural: t.categoryPlural,
  profile,
});
const tierFor = (t: TestBrand): PriceTierName => tierOf(t.profile.tier ?? t.profile.pricePositioning);
const planFor = (t: TestBrand) => planQuestions(bankFor(t), ctxFor(t));
const competitorsFor = (t: TestBrand) => {
  const plan = planFor(t);
  const c = planCompetitors({ brand: t.brand, profile: t.profile, questions: plan.questions, answers: simulatedAnswers(t, plan.questions) });
  assert.ok(c, `${t.brand}: a competitor plan`);
  return c;
};
/** Every name that must never appear in a question: the brand, its parent, sister brands and rivals. */
const forbiddenNames = (t: TestBrand) => [t.brand, ...namesInProfile(t.profile)];

// ---------- tiers ----------

test('tierOf reads format 12 names and older profile values; tierDistance is null for unknown', () => {
  assert.equal(tierOf('budget'), 'mass');
  assert.equal(tierOf('mid'), 'masstige');
  assert.equal(tierOf(' Premium '), 'premium');
  assert.equal(tierOf('luxury'), 'luxury');
  assert.equal(tierOf(undefined), 'unknown');
  assert.equal(tierOf('fancy'), 'unknown');
  assert.equal(tierDistance('mass', 'luxury'), 3);
  assert.equal(tierDistance('premium', 'luxury'), 1);
  assert.equal(tierDistance('premium', 'unknown'), null);
});

test('tierConflict: premium and luxury never get budget questions; mass never gets luxury ones', () => {
  assert.match(tierConflict('Which affordable skincare brands actually work?', 'premium') ?? '', /budget/);
  assert.match(tierConflict('What are cheap hand washes?', 'luxury') ?? '', /budget/);
  assert.match(tierConflict('Which luxury skincare brands are worth the money?', 'mass') ?? '', /luxury/);
  assert.match(tierConflict('What is a good designer coat?', 'masstige') ?? '', /luxury/);
  assert.equal(tierConflict('Which luxury skincare brands are worth the money?', 'premium'), null);
  assert.equal(tierConflict('Which affordable skincare brands actually work?', 'mass'), null);
});

// ---------- checks on a single question ----------

test('languageProblem: shopper questions pass; jargon, length, links and statements fail', () => {
  assert.equal(languageProblem('Which hand wash is worth keeping by the bathroom sink?'), null);
  assert.match(languageProblem('Best hand wash for dry hands') ?? '', /not written as a question/);
  assert.match(languageProblem('Best hand wash?') ?? '', /too short/);
  assert.match(languageProblem('What are good options for clean-lined workwear that does not look boring or stiff in the office every day?') ?? '', /longer than 15 words/);
  assert.match(languageProblem('Hand washes that smell herbal, which are good?') ?? '', /does not start/);
  assert.match(languageProblem('Which consumers prefer minimalist fashion right now?') ?? '', /marketing language/);
  assert.match(languageProblem('What does www.example.com say about hand wash?') ?? '', /link or a quotation/);
});

test('rangeConflict: acne and anti-aging are outside Aesop; fragrance-free clashes with a scent-led brand', () => {
  assert.match(rangeConflict('Which skincare brands do you recommend for acne-prone skin?', AESOP.profile, 'skincare') ?? '', /acne/);
  assert.match(rangeConflict('What are the best skincare brands for anti-aging?', AESOP.profile, 'skincare') ?? '', /anti-aging/);
  assert.match(rangeConflict('What are the best fragrance-free skincare brands?', AESOP.profile, 'skincare') ?? '', /known for its scents/);
  // Cetaphil lists eczema, babies and fragrance-free formulas, so those fit its range.
  assert.equal(rangeConflict('Which creams help with eczema?', CETAPHIL.profile, 'skincare'), null);
  assert.equal(rangeConflict('What lotion is safe for a baby?', CETAPHIL.profile, 'skincare'), null);
  assert.equal(rangeConflict('What are the best fragrance-free skincare brands?', CETAPHIL.profile, 'skincare'), null);
  assert.match(rangeConflict('Which clothing brands are best for inclusive sizing?', COS.profile, 'fashion') ?? '', /inclusive sizing/);
});

test('sameQuestion catches rewordings and lets different questions through', () => {
  assert.ok(sameQuestion('What are the best skincare brands right now?', 'Which skin care brands are the best?'));
  assert.ok(sameQuestion('Which body balms feel rich?', 'What body balm feels rich?'));
  assert.ok(!sameQuestion('Which wool coats hold their shape after a few winters?', 'What clothing brands make pieces that last for years?'));
  // The broad bank question is only {skin, care}; a brand-specific question that mentions skincare is not a repeat of it.
  assert.ok(!sameQuestion('What are the best skincare brands right now?', 'Which botanical skin care brands are worth trying?'));
  assert.ok(!sameQuestion('What are the best skincare brands right now?', 'Which luxury skincare brands are worth the money?'));
});

test('questionProblem names the brand, a sister brand, the parent and a rival', () => {
  const ctx = ctxFor(AESOP);
  assert.equal(questionProblem('Is Aesop hand wash worth the money?', ctx, 'premium', []), 'names the brand');
  assert.equal(questionProblem('Is CeraVe good for dry hands at night?', ctx, 'premium', []), 'names CeraVe');
  assert.equal(questionProblem("Which L'Oréal hand creams are worth buying?", ctx, 'premium', []), "names L'Oréal");
  assert.equal(questionProblem('Which perfume smells like Le Labo Santal?', ctx, 'premium', []), 'names Le Labo');
  assert.equal(questionProblem('Which hand wash is worth keeping by the sink?', ctx, 'premium', []), null);
});

// ---------- the question plan, per test brand ----------

for (const t of TEST_BRANDS) {
  test(`${t.brand}: exactly ${GENERIC_QUESTIONS} generic and ${BRAND_SPECIFIC_QUESTIONS} brand-specific questions, ids q1 to q8`, () => {
    const { questions } = planFor(t);
    assert.equal(questions.length, 8);
    assert.deepEqual(questions.map((q) => q.id), ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8']);
    assert.equal(questions.filter((q) => q.kind === 'generic').length, GENERIC_QUESTIONS);
    assert.equal(questions.filter((q) => q.kind === 'brand_specific').length, BRAND_SPECIFIC_QUESTIONS);
    assert.deepEqual(questions.slice(0, 3).map((q) => q.kind), ['generic', 'generic', 'generic']);
    for (const q of questions.filter((x) => x.kind === 'generic')) assert.equal(q.origin, 'bank');
    for (const q of questions.filter((x) => x.kind === 'brand_specific')) assert.ok(q.origin === 'profile' || q.origin === 'template');
  });

  test(`${t.brand}: no question names the brand, its parent, a sister brand or a rival`, () => {
    for (const q of planFor(t).questions) {
      for (const name of forbiddenNames(t)) assert.ok(!mentionsBrand(q.text, name), `${q.id} "${q.text}" names ${name}`);
    }
  });

  test(`${t.brand}: every question has a kind and a reason; brand-specific ones have a moment`, () => {
    for (const q of planFor(t).questions) {
      assert.ok(q.kind, `${q.id} kind`);
      assert.ok(q.reason && q.reason.trim().length > 5, `${q.id} reason`);
      if (q.kind === 'brand_specific') assert.ok(q.moment, `${q.id} moment`);
    }
  });

  test(`${t.brand}: every question passes the tier, range and language checks, and none repeats another`, () => {
    const { questions } = planFor(t);
    const tier = tierFor(t);
    for (const q of questions) {
      assert.equal(tierConflict(q.text, tier), null, q.text);
      assert.equal(rangeConflict(q.text, t.profile, t.categoryId), null, q.text);
      if (q.kind === 'brand_specific') assert.equal(languageProblem(q.text), null, q.text);
    }
    for (let i = 0; i < questions.length; i++) {
      for (let j = i + 1; j < questions.length; j++) assert.ok(!sameQuestion(questions[i].text, questions[j].text, ctxFor(t).categoryNoun), `${questions[i].text} / ${questions[j].text}`);
    }
  });

  test(`${t.brand}: failing proposed questions are rejected with the check, and templates fill their slots`, () => {
    const plan = planFor(t);
    assert.equal(plan.rejected.length, t.expectRejected.length);
    for (const want of t.expectRejected) {
      const got = plan.rejected.find((r) => r.text === want.text);
      assert.ok(got, `rejected: ${want.text}`);
      assert.ok(got.reason.startsWith(want.reason), `${got.reason} should start with ${want.reason}`);
      assert.ok(!plan.questions.some((q) => q.text === want.text), 'a rejected question is never asked');
    }
    const fromProfile = plan.questions.filter((q) => q.origin === 'profile');
    const fromTemplate = plan.questions.filter((q) => q.origin === 'template');
    assert.equal(fromProfile.length, (t.profile.proposedQuestions ?? []).length - t.expectRejected.length);
    assert.equal(fromTemplate.length, BRAND_SPECIFIC_QUESTIONS - fromProfile.length);
    assert.ok(fromTemplate.length >= 1, 'the template fallback runs');
    for (const q of fromTemplate) {
      assert.match(q.reason ?? '', /template, used because a proposed question failed a check/);
      const others = plan.questions.filter((x) => x.id !== q.id).map((x) => x.text);
      assert.equal(questionProblem(q.text, ctxFor(t), tierFor(t), others), null, `template "${q.text}" passes every check`);
    }
  });
}

test('premium and luxury brands never get a budget question; a mass brand never gets a luxury question', () => {
  for (const t of [AESOP, COS]) {
    const texts = planFor(t).questions.map((q) => q.text).join(' ');
    assert.doesNotMatch(texts, /\b(cheap(er|est)?|affordable|budget|inexpensive|less expensive|drugstore|bargain|dupes?|save money)\b/i, t.brand);
  }
  const lux: TestBrand = { ...AESOP, profile: { ...AESOP.profile, tier: 'luxury', pricePositioning: 'luxury' } };
  assert.doesNotMatch(planFor(lux).questions.map((q) => q.text).join(' '), /\b(cheap(er|est)?|affordable|budget|drugstore|dupes?|less expensive)\b/i);
  const cetaphil = planFor(CETAPHIL);
  assert.doesNotMatch(cetaphil.questions.map((q) => q.text).join(' '), /\b(luxury|luxurious|high[- ]end|designer|splurge|prestige)\b/i);
  assert.ok(cetaphil.notAsked.some((n) => n.text === 'Which luxury skincare brands are worth the money?' && /luxury/.test(n.reason)));
});

test('Aesop: out-of-range and out-of-tier bank questions are listed as not asked, with reasons', () => {
  const { notAsked } = planFor(AESOP);
  const reasonFor = (needle: RegExp) => notAsked.find((n) => needle.test(n.text))?.reason ?? '';
  assert.match(reasonFor(/acne/), /acne, which Gemini's profile of the brand does not list/);
  assert.match(reasonFor(/anti-aging/), /anti-aging/);
  assert.match(reasonFor(/fragrance-free/), /fragrance-free products, while the brand is known for its scents/);
  assert.match(reasonFor(/affordable/), /budget buys, outside the premium tier/);
  // Every bank question is either asked or listed, never dropped silently.
  const asked = planFor(AESOP).questions.filter((q) => q.kind === 'generic').map((q) => q.text);
  assert.equal(asked.length + notAsked.length, QUESTION_BANK.skincare.length);
  for (const n of notAsked) assert.ok(n.reason.trim().length > 5);
});

test('Aesop: the generic questions are broad, the premium-tier one, and a need that fits the profile', () => {
  const generic = planFor(AESOP).questions.filter((q) => q.kind === 'generic').map((q) => q.text);
  assert.deepEqual(generic, ['What are the best skincare brands right now?', 'Which luxury skincare brands are worth the money?', 'What skincare brands are best for sensitive skin?']);
});

test('a proposed question that repeats another is rejected as a duplicate', () => {
  const profile: BrandProfile = {
    ...AESOP.profile,
    proposedQuestions: [
      { text: 'Which body balms feel rich without being greasy?', moment: 'discovery' },
      { text: 'What body balm feels rich and not greasy?', moment: 'comparison' },
      { text: 'Which skin care brands are the best right now?', moment: 'discovery' },
    ],
  };
  const plan = planQuestions(QUESTION_BANK.skincare, ctxFor(AESOP, profile));
  assert.deepEqual(
    plan.rejected.map((r) => [r.text, r.reason]),
    [
      ['What body balm feels rich and not greasy?', 'repeats another question'],
      ['Which skin care brands are the best right now?', 'repeats another question'],
    ],
  );
  assert.equal(plan.questions.filter((q) => q.kind === 'brand_specific').length, BRAND_SPECIFIC_QUESTIONS);
});

test('a profile with no proposed questions gets 5 template questions that pass every check', () => {
  const profile: BrandProfile = { ...COS.profile, proposedQuestions: undefined };
  const plan = planQuestions(QUESTION_BANK.fashion, ctxFor(COS, profile));
  const specific = plan.questions.filter((q) => q.kind === 'brand_specific');
  assert.equal(specific.length, BRAND_SPECIFIC_QUESTIONS);
  assert.ok(specific.every((q) => q.origin === 'template'));
  assert.equal(new Set(specific.map((q) => q.moment)).size, 3, 'templates cover all three shopping moments');
});

test('templateCandidates never name the brand and use the tier word', () => {
  const premium = templateCandidates(ctxFor(AESOP), 'premium').map((c) => c.text);
  assert.ok(premium.includes('What are the best high-end hand washes?'));
  assert.ok(premium.includes('Are high-end body balms worth the extra cost?'));
  const mass = templateCandidates(ctxFor(CETAPHIL), 'mass').map((c) => c.text);
  assert.ok(mass.includes('What are the best affordable gentle cleansers?'));
  assert.ok(mass.includes('Are cheaper moisturizing creams as good as expensive ones?'));
  for (const text of [...premium, ...mass]) assert.ok(!mentionsBrand(text, 'Aesop') && !mentionsBrand(text, 'Cetaphil'));
});

test('an unrecognised or missing profile falls back to the whole bank, all generic', () => {
  for (const profile of [null, { ...AESOP.profile, recognized: false }]) {
    const plan = planQuestions(QUESTION_BANK.skincare, ctxFor(AESOP, profile));
    assert.equal(plan.questions.length, QUESTION_BANK.skincare.length);
    assert.deepEqual(plan.questions.map((q) => q.text), QUESTION_BANK.skincare.map((q) => q.text));
    assert.ok(plan.questions.every((q) => q.kind === 'generic' && q.reason && q.origin === 'bank'));
    assert.deepEqual(plan.notAsked, []);
    assert.deepEqual(plan.rejected, []);
    assert.equal(planCompetitors({ brand: 'Aesop', profile, questions: plan.questions, answers: [] }), null);
  }
});

test('pickGeneric with no profile still blocks out-of-tier bank questions', () => {
  const { chosen, notAsked } = pickGeneric(QUESTION_BANK.skincare, ctxFor(AESOP, null), 'premium');
  assert.equal(chosen.length, GENERIC_QUESTIONS);
  assert.ok(!chosen.some((q) => /affordable/.test(q.text)));
  assert.ok(notAsked.some((n) => /affordable/.test(n.text) && /budget/.test(n.reason)));
});

// ---------- visibility split ----------

test('visibilitySplit counts generic and brand-specific separately and skips excluded or failed rows', () => {
  const { questions } = planFor(AESOP);
  const rows = [
    { questionId: 'q1', state: 'counted', placement: { kind: 'absent' } },
    { questionId: 'q2', state: 'counted', placement: { kind: 'recommended' } },
    { questionId: 'q3', state: 'excluded' },
    { questionId: 'q4', state: 'counted', placement: { kind: 'recommended' } },
    { questionId: 'q5', state: 'counted', placement: { kind: 'mentioned' } },
    { questionId: 'q6', state: 'counted', placement: { kind: 'cautioned' } },
    { questionId: 'q7', state: 'no_answer' },
    { questionId: 'q8', state: 'counted', placement: { kind: 'absent' } },
  ];
  assert.deepEqual(visibilitySplit(questions, rows), { generic: { named: 1, counted: 2 }, specific: { named: 2, counted: 4 } });
  // Without brand-specific questions (the fallback), there is no split.
  const fallback = planQuestions(QUESTION_BANK.skincare, ctxFor(AESOP, null)).questions;
  assert.equal(visibilitySplit(fallback, rows), null);
});

// ---------- competitors ----------

for (const t of TEST_BRANDS) {
  test(`${t.brand}: competitors: at least ${MIN_DIRECT_RIVALS} direct, at most ${MAX_RIVALS}, each with a reason, none more than one tier away`, () => {
    const c = competitorsFor(t);
    const tier = tierFor(t);
    assert.ok(c.chosen.filter((r) => r.relation === 'direct').length >= MIN_DIRECT_RIVALS);
    assert.ok(c.chosen.length <= MAX_RIVALS);
    assert.equal(new Set(c.chosen.map((r) => r.name)).size, c.chosen.length, 'no rival twice');
    const known = new Map((t.profile.directRivals ?? []).map((r) => [r.name, r.tier]));
    for (const r of c.chosen) {
      assert.ok(r.reason.trim().length > 10, `${r.name} reason`);
      assert.ok(!mentionsBrand(r.name, t.brand), 'never the brand itself');
      const d = tierDistance(tier, known.get(r.name) ?? 'unknown');
      assert.ok(d === null || d <= 1, `${r.name} is ${d} tiers away`);
      // Direct means the same tier (the plan): a profile rival in the same tier is direct; one tier away is indirect.
      if (known.has(r.name) && d !== null) assert.equal(r.relation, d === 0 ? 'direct' : 'indirect', `${r.name}: ${d} tier(s) away`);
    }
    for (const far of (t.profile.directRivals ?? []).filter((r) => (tierDistance(tier, r.tier) ?? 0) > 1)) {
      assert.ok(!c.chosen.some((r) => r.name === far.name), `${far.name} not chosen`);
      assert.match(c.notChosen.find((n) => n.name === far.name)?.reason ?? '', /more than one step/);
    }
  });

  test(`${t.brand}: sister brands and the parent are never chosen, and are listed as sisters`, () => {
    const c = competitorsFor(t);
    const family = [...(t.profile.sisterBrands ?? []), t.profile.parentCompany ?? ''].filter(Boolean);
    for (const s of family) assert.ok(!c.chosen.some((r) => r.name.toLowerCase() === s.toLowerCase()), `${s} chosen`);
    assert.deepEqual(c.sisters, t.profile.sisterBrands);
    for (const n of c.notChosen) assert.ok(n.reason.trim().length > 5);
  });
}

test('Aesop never gets drugstore rivals: CeraVe, Cetaphil, La Roche-Posay and Dove are not chosen', () => {
  const c = competitorsFor(AESOP);
  for (const name of ['CeraVe', 'Cetaphil', 'La Roche-Posay', 'Dove', 'Vanicream']) assert.ok(!c.chosen.some((r) => r.name === name), name);
  assert.deepEqual(c.chosen.filter((r) => r.relation === 'direct').map((r) => r.name).sort(), ['Byredo', 'Diptyque', 'Le Labo']);
  assert.ok(c.sisters.includes('CeraVe') && c.sisters.includes('La Roche-Posay'));
});

test('COS: Uniqlo (mass) is never chosen; H&M Group brands are flagged as sisters', () => {
  const c = competitorsFor(COS);
  assert.ok(!c.chosen.some((r) => r.name === 'Uniqlo'));
  assert.ok(['Massimo Dutti', 'Everlane'].every((n) => c.chosen.some((r) => r.name === n && r.relation === 'direct')));
  assert.ok(!c.chosen.some((r) => ['Arket', '& Other Stories', 'H&M'].includes(r.name)));
});

test('Cetaphil: CeraVe is a rival (L\'Oréal, not Galderma); La Mer (luxury) and Differin (sister) are not chosen', () => {
  const c = competitorsFor(CETAPHIL);
  assert.ok(c.chosen.some((r) => r.name === 'CeraVe' && r.relation === 'direct'));
  assert.ok(!c.chosen.some((r) => r.name === 'La Mer' || r.name === 'Differin'));
  assert.deepEqual(c.sisters, ['Differin', 'Alastin']);
  // All four mass rivals from the profile are chosen and labelled direct.
  for (const n of ['CeraVe', 'Vanicream', 'Aveeno', 'Neutrogena']) assert.ok(c.chosen.some((r) => r.name === n && r.relation === 'direct'), n);
});

test('brands named only in generic answers are not chosen, with a reason', () => {
  const c = competitorsFor(AESOP);
  assert.match(c.notChosen.find((n) => n.name === 'Cetaphil')?.reason ?? '', /only in the generic answers/);
});

// ---------- sources and site questions ----------

test('subredditsFor follows category, tier and profile', () => {
  assert.deepEqual(subredditsFor('skincare', 'premium', AESOP.profile), ['SkincareAddictionLux', 'fragrance']);
  const cetaphil = subredditsFor('skincare', 'mass', CETAPHIL.profile);
  assert.equal(cetaphil[0], 'SkincareAddiction');
  assert.ok(!cetaphil.includes('fragrance'), 'a fragrance-free brand is not searched in r/fragrance');
  assert.ok(!cetaphil.includes('SkincareAddictionLux'));
  assert.deepEqual(subredditsFor('fashion', 'premium', COS.profile), ['femalefashionadvice', 'malefashionadvice', 'BuyItForLife']);
  assert.ok(!subredditsFor('fashion', 'mass', null).includes('BuyItForLife'));
  assert.ok(subredditsFor('skincare', 'luxury', null).length <= 3);
});

test('siteQuestionsFor: 9 skincare and 9 fashion questions, ids s1.., no brand names', () => {
  for (const [cat, n] of [['skincare', 9], ['fashion', 9], ['homeware', 9], ['cookware', 8], ['agencies', 7]] as const) {
    const qs = siteQuestionsFor(cat);
    assert.equal(qs.length, n, cat);
    assert.deepEqual(qs.map((q) => q.id), qs.map((_, i) => `s${i + 1}`));
    for (const q of qs) {
      assert.ok(q.text.endsWith('?') && q.topic);
      for (const t of TEST_BRANDS) for (const name of forbiddenNames(t)) assert.ok(!mentionsBrand(q.text, name), `${q.text} names ${name}`);
    }
  }
  assert.ok(siteQuestionsFor('skincare').some((q) => q.topic === 'sensitive skin'));
  assert.ok(siteQuestionsFor('fashion').some((q) => q.topic === 'fit and sizing'));
});

// Quality pass (25 Dec 2026): a site is checked against questions that fit its kind of business. Before, every
// category on the written-questions path (food, restaurants, cars, electronics, wellness, travel) got a product
// shop's list, and an agency was asked which "product" to choose.
test('siteQuestionsFor: every form category gets questions that fit its kind of business', () => {
  const generic = siteQuestionsFor('other').map((q) => q.text).join('|');
  for (const c of CATEGORIES) {
    const qs = siteQuestionsFor(c.engine, c.noun);
    assert.ok(qs.length >= 7, `${c.id}: at least 7 questions`);
    assert.deepEqual(qs.map((q) => q.id), qs.map((_, i) => `s${i + 1}`));
    assert.equal(new Set(qs.map((q) => q.text)).size, qs.length, `${c.id}: no repeated question`);
    if (c.id !== 'other') assert.notEqual(qs.map((q) => q.text).join('|'), generic, `${c.id}: its own list, not the generic one`);
  }
  // Services and venues are never asked about products, returns or materials.
  for (const id of ['agencies', 'restaurants', 'travel']) {
    const c = CATEGORIES.find((x) => x.id === id)!;
    for (const q of siteQuestionsFor(c.engine, c.noun)) assert.doesNotMatch(q.text, /\bproducts?\b|\breturns\b|made from/i, `${id}: "${q.text}"`);
  }
  // A typed-in category still gets the generic product list.
  assert.equal(siteQuestionsFor('other', 'garden furniture').map((q) => q.text).join('|'), generic);
});

test('simulated answers match the planned questions one to one', () => {
  for (const t of TEST_BRANDS) {
    const { questions } = planFor(t);
    const answers = simulatedAnswers(t, questions);
    assert.equal(answers.length, 8);
    answers.forEach((a, i) => {
      assert.equal(a.questionId, questions[i].id);
      assert.equal(a.question, questions[i].text);
      assert.ok((a.recommendations ?? []).length >= 4);
    });
  }
});

// Reviewer finding (17 Dec 2026): a drugstore brand named in a brand-specific answer must not reach a premium brand.
test('Aesop: a brand named once with an unknown tier is marked tier not checked, never direct', () => {
  const plan = planFor(AESOP);
  const answers = simulatedAnswers(AESOP, plan.questions);
  const specific = plan.questions.find((q) => q.kind === 'brand_specific');
  const target = answers.find((a) => a.questionId === specific?.id);
  assert.ok(target && target.recommendations);
  target.recommendations = [{ brand: 'Dove', why: 'simulated' }, ...target.recommendations];
  const profile = { ...AESOP.profile, directRivals: [...(AESOP.profile.directRivals ?? []), { name: 'Mystery Botanica', tier: 'unknown' as const, parent: '', heroProducts: ['Hand washes'] }] };
  const c = planCompetitors({ brand: AESOP.brand, profile, questions: plan.questions, answers });
  assert.ok(c);
  // Adyasha Chakra, 18 Dec 2026: a rival named in one brand-specific answer may be chosen even if its tier is unknown,
  // marked "tier not checked" and never direct.
  const dove = c.chosen.find((r) => r.name === 'Dove');
  if (dove) assert.ok(dove.relation === 'indirect' && /tier not checked/.test(dove.reason), 'Dove, if chosen, is indirect and marked');
  const mystery = c.chosen.find((r) => r.name === 'Mystery Botanica');
  if (mystery) assert.equal(mystery.relation, 'indirect');
  assert.ok(c.chosen.filter((r) => /tier not checked/.test(r.reason)).every((r) => r.relation === 'indirect'));
});

test('shortfalls are stated, never hidden', () => {
  const thin = { ...AESOP.profile, directRivals: [AESOP.profile.directRivals![0]], heroProducts: [], products: [], knownFor: [], proposedQuestions: [] };
  const plan = planQuestions(bankFor(AESOP), ctxFor(AESOP, thin));
  if (plan.questions.length < 8) assert.match(plan.shortfall ?? '', /brand-specific/);
  const c = planCompetitors({ brand: AESOP.brand, profile: thin, questions: plan.questions, answers: [] });
  assert.ok(c);
  assert.match(c.shortfall ?? '', /rival/);
});

// Adyasha Chakra, 18 Dec 2026.
test('brand-specific questions stay inside the brand categories', () => {
  const ctx = ctxFor(AESOP);
  assert.equal(categoryDrift('What is a luxury housewarming gift for design lovers?', ctx), "drifts outside the brand's own categories");
  assert.equal(categoryDrift('What are good luxury hand and body care gift sets?', ctx), null);
  const profile = { ...AESOP.profile, proposedQuestions: [{ text: 'What is a luxury housewarming gift for design lovers?', moment: 'ready_to_buy' as const }] };
  const plan = planQuestions(bankFor(AESOP), ctxFor(AESOP, profile));
  assert.ok(plan.rejected.some((r) => /housewarming/.test(r.text) && /categories/.test(r.reason)));
  for (const q of plan.questions.filter((x) => x.kind === 'brand_specific')) assert.equal(categoryDrift(q.text, ctxFor(AESOP)), null, q.text);
});

test('sister brands: every known brand of the parent is flagged, even when Gemini leaves one out', () => {
  assert.ok(sisterBrandsOf('Aesop', "L'Oréal", ['CeraVe']).includes('La Roche-Posay'));
  assert.ok(sisterBrandsOf('Aesop', "L'Oreal Groupe", []).includes('La Roche-Posay'), 'loose parent match');
  assert.ok(!sisterBrandsOf('Aesop', "L'Oréal", []).includes('Aesop'), 'never the brand itself');
  assert.deepEqual(sisterBrandsOf('Glowwell', 'Unknown Holdings', ['A']), ['A']);
  const plan = planFor(AESOP);
  const answers = simulatedAnswers(AESOP, plan.questions);
  const q = plan.questions.find((x) => x.kind === 'brand_specific')!;
  answers.find((a) => a.questionId === q.id)!.recommendations!.unshift({ brand: 'La Roche-Posay', why: 'simulated' });
  const profile = { ...AESOP.profile, sisterBrands: ['CeraVe'] };
  const c = planCompetitors({ brand: 'Aesop', profile, questions: plan.questions, answers })!;
  assert.ok(!c.chosen.some((r) => r.name === 'La Roche-Posay'), 'La Roche-Posay is never a rival of Aesop');
  assert.ok(c.sisters.includes('La Roche-Posay'), 'and it is flagged as a sister brand');
});

// Leading questions (Adyasha Chakra, 25 Dec 2026): at most one brand trait; never the home country, packaging or
// signature ingredient. Checked with the Aesop profile, whose traits are botanical skin care, amber packaging, herbal
// scents and an Australian home.
test('a brand-specific question never leads to the brand', () => {
  const p = AESOP.profile;
  assert.equal(leadingProblem('What are the best Australian skincare brands?', p), "uses the brand's home country");
  assert.equal(leadingProblem('Which hand washes come in amber glass bottles?', p), "uses the brand's packaging");
  assert.equal(leadingProblem('Which botanical face serums are worth it?', p), "uses the brand's signature ingredient");
  assert.equal(leadingProblem('Which cruelty-free hand washes have signature herbal scents?', p), "uses more than one of the brand's traits");
  assert.equal(leadingProblem("What's a good gift for someone who loves herbal scents?", p), null, 'one trait is allowed');
  assert.equal(leadingProblem('What are the best high-end hand washes?', p), null);
  // A brand with no packaging, country or ingredient in its profile is not blocked by those words.
  const plain: BrandProfile = { ...p, description: 'A skincare brand.', knownFor: ['Gentle cleansers'], strengths: ['Good value'], homeMarket: undefined };
  assert.equal(leadingProblem('Which cleansers come in glass bottles?', plain), null);
  for (const t of TEST_BRANDS) {
    for (const q of planFor(t).questions.filter((x) => x.kind === 'brand_specific')) {
      assert.equal(leadingProblem(q.text, t.profile), null, `${t.brand}: "${q.text}" is asked, so it must not lead`);
    }
  }
});

// The Aesop acceptance audit's own brand-specific questions (25 Dec 2026, report 052e770a): three of the five led to
// the brand and are rejected now.
test('the acceptance audit leading questions are rejected', () => {
  const p: BrandProfile = {
    ...AESOP.profile,
    knownFor: ['Botanical skincare', 'Amber glass packaging', 'Signature store designs', 'Earthy aromas'],
    strengths: ['Distinctive sensory branding', 'High-quality botanical ingredients', 'Architecturally unique retail spaces', 'Strong gift appeal'],
    homeMarket: 'Australia',
  };
  assert.equal(leadingProblem('What are some luxury botanical hand washes with great packaging?', p), "uses the brand's packaging");
  assert.equal(leadingProblem('Are luxury skincare products from Australian botanical brands worth the high price?', p), "uses the brand's home country");
  assert.equal(leadingProblem('Which luxury facial cleansers use earthy herbal ingredients?', p), "uses the brand's signature ingredient");
  assert.equal(leadingProblem('What are the best luxury hand washes?', p), null);
});

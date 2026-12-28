// V1.2 M3 (PR A): evidence-backed range exclusions (D1), honest content-gap wording (D2), the audit notice (D3),
// evidence-correctness follow-ups (D4: N1, N3, N4, N5, dated allowedTiers) and report format 11.
// Redis is the local test server (database 6, emptied before the audit); Gemini, Tavily and YouTube are SIMULATED.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test, { after, before } from 'node:test';
import { advanceJob, startAudit } from '../lib/audit/pipeline';
import type { JobData, JobMeta } from '../lib/audit/job';
import { loadReport } from '../lib/cache/reports';
import { resetGeminiFeatureMemory } from '../lib/clients/gemini';
import { READABLE_REPORT_VERSIONS, REPORT_FORMAT_VERSION } from '../lib/config';
import { claimedPriceTier } from '../lib/evidence/price';
import { quoteAppearsExactly } from '../lib/evidence/quotes';
import { arguesFromAbsence, checkExplicitExclusion, isHedged, onBrandDomain, statesNotOffered } from '../lib/evidence/range-exclusion';
import { evidenceClass } from '../lib/evidence/relevance';
import { complaintPassagesFor } from '../lib/evidence/themes';
import { allowedTiers } from '../lib/quota/reservations';
import { buildAuditNotice, depthEffects, GEMINI_CEILING_NOTICE, NOTICE_GROUP, UNCLASSIFIED_NOTICE } from '../lib/report/audit-notice';
import { computeCore, outOfRangeQuestions, unusedRangeVerdicts } from '../lib/report/core';
import { VARIANCE_DISCLOSURE } from '../lib/report/disclosures';
import { gapPoints, scoreContentGap } from '../lib/scoring/content-gap';
import type { CategoryQuestion, ChecklistItem, GeminiAnswer, Report, SitePage, Theme, WarningCode } from '../lib/types';
import { validateAuditInput } from '../lib/validation/input';
import { SiteAnalysisSchema } from '../lib/validation/model-output';
import { installMockFetch, newMockState, type MockState } from './helpers/mock-apis';
import { startShim, type Shim } from './helpers/upstash-shim';

// ---------------------------------------------------------------------------------------------------------------
// D1: an exclusion needs an explicit statement on the brand's own site
// ---------------------------------------------------------------------------------------------------------------

const DOMAIN = 'maison-cuivre.example';
const sitePage = (id: string, text: string, url = `https://www.${DOMAIN}/${id.toLowerCase()}`): SitePage => ({ id, url, title: id, text, section: 'faq' });
const PAGES = new Map<string, SitePage>(
  [
    sitePage('S1', 'Frequently asked questions. We do not make knives or cutlery. Our pans ship worldwide.'),
    sitePage('S2', "Our range. We don't offer tinted sunscreen in our range. Mineral sunscreen is our bestseller."),
    sitePage('S3', 'Care and stock. Maternity wear is not available in our stores or online.'),
    sitePage('S4', 'We make copper saucepans, frying pans and bakeware. We make only cookware.'),
    sitePage('S5', 'Our steel. We never compromise on the steel in our knives.'),
    sitePage('S6', 'Sizing. We do not offer petite sizes. Tinted sunscreen is temporarily out of stock. We did not make knives.'),
    sitePage('X1', 'We do not make knives or cutlery.', `https://www.other-shop.example/x1`),
  ].map((p) => [p.id, p]),
);
const candidate = (over: Partial<Parameters<typeof checkExplicitExclusion>[0]>) =>
  checkExplicitExclusion(
    { exclusionType: 'explicit_exclusion', pageId: 'S1', quote: 'We do not make knives or cutlery.', categoryTerm: 'knives', reason: 'The FAQ says so', questionText: "Which brands make the best chef's knives?", ...over },
    PAGES,
    DOMAIN,
  );

test('D1 positive P1: "We do not make knives or cutlery." excludes the chef\'s knives question', () => {
  const r = candidate({});
  assert.ok(r.ok);
  assert.deepEqual(r.ok && r.ref, { pageId: 'S1', url: `https://www.${DOMAIN}/s1`, quote: 'We do not make knives or cutlery.' });
});

test("D1 positive P2: \"We don't offer tinted sunscreen in our range.\" excludes the tinted sunscreen question", () => {
  const r = candidate({ pageId: 'S2', quote: "We don't offer tinted sunscreen in our range.", categoryTerm: 'tinted sunscreen', questionText: 'Which brands make the best tinted sunscreen?' });
  assert.ok(r.ok);
});

test('D1 positive P3: the passive "Maternity wear is not available in our stores or online." excludes the question', () => {
  const r = candidate({ pageId: 'S3', quote: 'Maternity wear is not available in our stores or online.', categoryTerm: 'maternity wear', questionText: 'Which brands sell maternity wear?' });
  assert.ok(r.ok);
});

test('D1 negative N1 (COS, inclusive sizing): no quote and an absence-based reason, so the question is counted', () => {
  const cos = checkExplicitExclusion(
    { exclusionType: 'none', pageId: '', quote: '', categoryTerm: '', reason: 'The provided text does not show inclusive sizing offerings', questionText: 'Which clothing brands offer inclusive sizing?' },
    PAGES,
    'cos.com',
  );
  assert.deepEqual(cos, { ok: false, rejection: 'not_explicit' });
  // Even marked "explicit", an empty quote is rejected, and the reason itself argues from absence.
  assert.deepEqual(candidate({ quote: '', categoryTerm: '', reason: 'The provided text does not show inclusive sizing offerings' }), { ok: false, rejection: 'no_quote' });
  assert.ok(arguesFromAbsence('The provided text does not show inclusive sizing offerings'));
});

test('D1 negative N2: a description of other products is not a statement that the brand does not offer knives', () => {
  assert.deepEqual(candidate({ pageId: 'S4', quote: 'We make copper saucepans, frying pans and bakeware.', categoryTerm: 'knives' }), { ok: false, rejection: 'term_not_in_quote' });
  assert.deepEqual(candidate({ pageId: 'S4', quote: 'We make copper saucepans, frying pans and bakeware.', categoryTerm: 'frying pans', questionText: 'Which brands make the best frying pans?' }), { ok: false, rejection: 'not_a_statement_of_absence' });
});

test('D1 negative N3: an exclusive-range statement ("We make only cookware.") is not accepted', () => {
  assert.deepEqual(candidate({ pageId: 'S4', quote: 'We make only cookware.', categoryTerm: 'cookware', questionText: 'Which cookware brands make knives?' }), { ok: false, rejection: 'not_a_statement_of_absence' });
});

test('D1 negative N4: a negation that is not about offering ("We never compromise on the steel in our knives.")', () => {
  assert.deepEqual(candidate({ pageId: 'S5', quote: 'We never compromise on the steel in our knives.' }), { ok: false, rejection: 'not_a_statement_of_absence' });
});

test('D1 negative N5: a different category ("We do not offer petite sizes." for an inclusive-sizing question)', () => {
  assert.deepEqual(candidate({ pageId: 'S6', quote: 'We do not offer petite sizes.', categoryTerm: 'petite sizes', questionText: 'Which clothing brands offer inclusive sizing?' }), { ok: false, rejection: 'term_not_in_question' });
});

test('D1 negative N6: a hedged statement ("temporarily out of stock") does not establish absence', () => {
  const quote = 'Tinted sunscreen is temporarily out of stock.';
  assert.ok(isHedged(quote));
  const r = candidate({ pageId: 'S6', quote, categoryTerm: 'tinted sunscreen', questionText: 'Which brands make the best tinted sunscreen?' });
  assert.equal(r.ok, false);
  // Hedge words are rejected even inside an otherwise valid statement.
  assert.ok(isHedged("We don't offer tinted sunscreen yet."));
  assert.ok(isHedged('We currently do not make knives.'));
});

test('D1 negative N7: past tense ("We did not make knives.") is not accepted', () => {
  assert.equal(statesNotOffered('We did not make knives.', 'knives'), false);
  assert.deepEqual(candidate({ pageId: 'S6', quote: 'We did not make knives.' }), { ok: false, rejection: 'not_a_statement_of_absence' });
});

test('D1 negative N8: an unknown page, another host, a third-party quote, an invented or mismatched quote, or a short quote', () => {
  assert.deepEqual(candidate({ pageId: 'R3' }), { ok: false, rejection: 'page_unknown' }, 'a review or other non-site id is not a brand page');
  assert.deepEqual(candidate({ pageId: 'X1' }), { ok: false, rejection: 'page_off_domain' }, 'the cited page must be on the brand domain');
  assert.deepEqual(candidate({ quote: 'We do not make knives of any kind, ever.' }), { ok: false, rejection: 'quote_not_found' }, 'invented quote');
  assert.deepEqual(candidate({ pageId: 'S2' }), { ok: false, rejection: 'quote_not_found' }, 'a real quote cited on the wrong page');
  assert.deepEqual(candidate({ quote: 'No knives.' }), { ok: false, rejection: 'quote_too_short' });
  assert.deepEqual(candidate({ reason: 'The pages do not mention knives' }), { ok: false, rejection: 'absence_reason' });
});

test('D1: the hostname check accepts the brand domain and its subdomains only', () => {
  assert.ok(onBrandDomain(`https://${DOMAIN}/faq`, DOMAIN));
  assert.ok(onBrandDomain(`https://shop.${DOMAIN}/faq`, `www.${DOMAIN}`));
  assert.ok(!onBrandDomain(`https://${DOMAIN}.evil.example/faq`, DOMAIN));
  assert.ok(!onBrandDomain('not a url', DOMAIN));
});

test('D1: full-quote matching has no partial-window fallback', () => {
  const page = 'We do not make knives or cutlery. Our pans ship worldwide.';
  assert.ok(quoteAppearsExactly('we do NOT make knives, or cutlery', page));
  assert.ok(!quoteAppearsExactly('We do not make knives or cutlery or forks', page), 'a longer quote with a matching run is not accepted');
  assert.ok(!quoteAppearsExactly('do not make knive', page), 'whole words only');
});

test('D1: the model output schema reads the new fields and falls back to "none" and empty strings', () => {
  const parsed = SiteAnalysisSchema.parse({
    question_relevance: [
      { question_id: 'q5', fit: 'out_of_range', reason: 'x', exclusion_type: 'explicit_exclusion', page_id: 's1', quote: 'We do not make knives.', category_term: 'knives' },
      { question_id: 'q6', fit: 'out_of_range', reason: 'y', exclusion_type: 'definitely' },
      { question_id: 'q7', fit: 'in_range', reason: 'z' },
    ],
  });
  assert.deepEqual(parsed.question_relevance.map((r) => [r.exclusion_type, r.page_id, r.quote, r.category_term]), [
    ['explicit_exclusion', 'S1', 'We do not make knives.', 'knives'],
    ['none', '', '', ''],
    ['none', '', '', ''],
  ]);
});

// Report-level D1 behaviour, on job data shaped as the website stage stores it.
const question = (id: string, text: string): CategoryQuestion => ({ id, intent: id, text });
const QUESTIONS = [
  question('q1', 'What are the best cookware brands right now?'),
  question('q2', "Which brands make the best chef's knives?"),
  question('q3', 'Which brands make the best cutlery?'),
  question('q4', 'Which brands make the best kitchen scissors?'),
  question('q5', 'Which brands make the best cast iron?'),
  question('q6', 'Which luxury cookware brands are worth the money?'),
];
const absentAnswer = (q: CategoryQuestion, recommendBrand = false): GeminiAnswer => ({
  id: `G${q.id.slice(1)}`,
  questionId: q.id,
  question: q.text,
  intent: q.intent,
  status: 'answered',
  answer: recommendBrand ? 'Maison Cuivre is the one to buy, then Other Co.' : 'Other Co leads here.',
  recommendations: recommendBrand ? [{ brand: 'Maison Cuivre', why: 'Great.' }, { brand: 'Other Co', why: 'Good.' }] : [{ brand: 'Other Co', why: 'Good.' }],
});
function jobData(relevance: NonNullable<JobData['siteAnalysis']>['relevance'], recommendIn: string[] = []): JobData {
  const pages = [1, 2, 3].map((n) => sitePage(`S${n}`, 'Copper pans for every kitchen. '.repeat(40)));
  return {
    questions: QUESTIONS,
    answers: QUESTIONS.map((q) => absentAnswer(q, recommendIn.includes(q.id))),
    site: { domain: DOMAIN, pages, secondSearchDone: true },
    siteAnalysis: {
      available: true,
      productLines: [{ name: 'Pans', ref: { pageId: 'S1', url: pages[0].url, quote: 'Copper pans for every kitchen.' } }],
      positioning: [],
      signatureClaim: null,
      relevance,
      coverage: [],
      pricePosition: null,
    },
  } as unknown as JobData;
}
const explicit = (questionId: string, term: string) => ({
  questionId,
  fit: 'out_of_range' as const,
  reason: 'The FAQ says so',
  exclusion: { ref: { pageId: 'S1', url: `https://www.${DOMAIN}/s1`, quote: `We do not make ${term}.` }, categoryTerm: term },
});

test('D1: only verdicts with a verified statement exclude; at most three are left out; the quote and page are kept', () => {
  const data = jobData([explicit('q2', 'knives'), explicit('q3', 'cutlery'), explicit('q4', 'kitchen scissors'), explicit('q5', 'cast iron'), { questionId: 'q1', fit: 'out_of_range', reason: 'The pages do not mention it' }]);
  const out = outOfRangeQuestions('Maison Cuivre', data);
  assert.deepEqual([...out.keys()], ['q2', 'q3', 'q4'], 'the cap of three still applies');
  assert.deepEqual(out.get('q2'), { kind: 'product_range', reason: `${DOMAIN} states: "We do not make knives."`, sourceUrl: `https://www.${DOMAIN}/s1`, quote: 'We do not make knives.' });
  assert.equal(out.has('q1'), false, 'a verdict with no statement is not used');
});

test('D1: re-counting a question can only keep or lower visibility; verdicts not used are marked on counted rows', () => {
  const meta = { brand: 'Maison Cuivre', categoryLabel: 'Cookware', categoryId: 'cookware' } as unknown as JobMeta;
  // Six questions; the brand is recommended first in q1. Before: q2 is left out on a verified statement (5 counted).
  // After: the same verdict has no statement, so q2 is counted (6 counted).
  const before = computeCore(meta, jobData([explicit('q2', 'knives')], ['q1']));
  const after = computeCore(meta, jobData([{ questionId: 'q2', fit: 'out_of_range', reason: 'Not on the pages' }], ['q1']));
  assert.equal(before.visibility.detail.excluded, 1);
  assert.equal(after.visibility.detail.excluded, 0);
  assert.equal(after.visibility.detail.counted, before.visibility.detail.counted + 1, 'the denominator grows');
  assert.equal(after.visibility.detail.creditSum, before.visibility.detail.creditSum, 'a re-counted question adds no credit (the brand was absent)');
  const score = (c: typeof before) => (c.visibility.metric.status === 'scored' ? c.visibility.metric.score : -1);
  assert.ok(score(before) > 0 && score(after) > 0, 'both are scored');
  assert.ok(score(after) <= score(before), `visibility can only stay the same or fall (${score(before)} -> ${score(after)})`);
  assert.deepEqual(after.visibility.detail.rows.filter((r) => r.rangeVerdictNotUsed).map((r) => r.questionId), ['q2']);
  assert.equal(after.visibility.detail.rangeVerdictsNotUsed, 1);
  assert.equal(before.visibility.detail.rangeVerdictsNotUsed, 0);
});

test('D1: verdicts on price-level questions, price-based reasons and questions where the brand was named are not marked', () => {
  const data = jobData(
    [
      { questionId: 'q6', fit: 'out_of_range', reason: 'Not a luxury brand' },
      { questionId: 'q4', fit: 'out_of_range', reason: 'The range is too affordable for this' },
      { questionId: 'q1', fit: 'out_of_range', reason: 'Not on the pages' },
      { questionId: 'q5', fit: 'out_of_range', reason: 'Not on the pages' },
    ],
    ['q1'],
  );
  assert.deepEqual([...unusedRangeVerdicts(data, new Map())].sort(), ['q1', 'q5']);
  const meta = { brand: 'Maison Cuivre', categoryLabel: 'Cookware', categoryId: 'cookware' } as unknown as JobMeta;
  const rows = computeCore(meta, data).visibility.detail.rows;
  assert.deepEqual(rows.filter((r) => r.rangeVerdictNotUsed).map((r) => r.questionId), ['q5'], 'q1 counts anyway because Gemini named the brand');
});

test('D1: job data saved before this change (no stored statement) excludes nothing and fails safe', () => {
  const old = jobData([{ questionId: 'q2', fit: 'out_of_range', reason: 'The site sells pans only' }]);
  assert.equal(outOfRangeQuestions('Maison Cuivre', old).size, 0);
});

// ---------------------------------------------------------------------------------------------------------------
// D2: the label changes, the score does not
// ---------------------------------------------------------------------------------------------------------------

test('D2: the scoring classes and points are unchanged (not_addressed = 1, touched on = 0.5, clear = 0)', () => {
  assert.equal(evidenceClass({ level: 'none' }), 'not_addressed');
  assert.equal(evidenceClass({ level: 'partial' }), 'touched_on');
  assert.equal(evidenceClass({ level: 'clear' }), 'clear');
  const items = (levels: ChecklistItem['level'][]) => levels.map((level, i) => ({ id: `c${i}`, level }) as ChecklistItem);
  assert.equal(gapPoints(items(['none', 'none', 'partial', 'clear'])), 2.5);
});

test('D2: every saved fixture from format 6 on re-scores to exactly the content gap score it was saved with', () => {
  // Since format 6, items that could not be assessed are left out of the score (core.ts does the same filter).
  let compared = 0;
  for (const version of [6, 7, 8, 9, 10]) {
    const report = JSON.parse(readFileSync(new URL(`./fixtures/report-format-${version}.json`, import.meta.url), 'utf8')) as Report;
    const { detail, metric } = report.contentGap;
    if (metric.status !== 'scored') continue;
    const scored = detail.checklist.filter((item) => evidenceClass(item) !== 'uncertain');
    assert.equal(gapPoints(scored), detail.points, `format ${version}: points`);
    const rescored = scoreContentGap({ domain: detail.domain, pagesRead: detail.pagesRead, sections: detail.sections, analysisAvailable: true, checklist: scored });
    assert.equal(rescored.status === 'scored' && rescored.score, metric.score, `format ${version}: score`);
    compared += 1;
  }
  assert.ok(compared >= 4, `scored fixtures compared: ${compared}`);
});

test('D2: the report shows "Not found in the pages read" and the relevance notes no longer say "not addressed"', () => {
  const contentGaps = readFileSync(new URL('../components/report/ContentGaps.tsx', import.meta.url), 'utf8');
  assert.match(contentGaps, /not_addressed: 'Not found in the pages read'/);
  const relevance = readFileSync(new URL('../lib/evidence/relevance.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(relevance, /counts as not addressed/);
  assert.match(relevance, /so it does not count as an answer/);
});

// ---------------------------------------------------------------------------------------------------------------
// D3: the audit notice
// ---------------------------------------------------------------------------------------------------------------

const ALL_CODES: WarningCode[] = [
  'site_unanalysed', 'site_unidentified', 'perception_unanalysed', 'competitors_unanalysed', 'reddit_unavailable', 'reviews_unavailable',
  'youtube_incomplete', 'profile_unavailable', 'claims_unchecked', 'comparison_unavailable', 'fixes_unavailable', 'youtube_skipped_no_key',
  'questions_fallback', 'identity_domain_verified', 'identity_unchecked',
];

test('D3: every warning code has exactly the approved group', () => {
  assert.deepEqual(Object.keys(NOTICE_GROUP).sort(), [...ALL_CODES].sort());
  const byGroup = (g: string) => ALL_CODES.filter((c) => NOTICE_GROUP[c] === g).sort();
  assert.deepEqual(byGroup('incomplete'), [
    'claims_unchecked', 'comparison_unavailable', 'competitors_unanalysed', 'fixes_unavailable', 'perception_unanalysed', 'profile_unavailable',
    'reddit_unavailable', 'reviews_unavailable', 'site_unanalysed', 'site_unidentified', 'youtube_incomplete',
  ]);
  assert.deepEqual(byGroup('optional_skipped'), ['youtube_skipped_no_key']);
  assert.deepEqual(byGroup('informational'), ['questions_fallback']);
  assert.deepEqual(byGroup('identity'), ['identity_domain_verified', 'identity_unchecked']);
});

test('D3: identity warnings never reach the notice (the identity banner shows them once)', () => {
  const notice = buildAuditNotice({
    notices: [{ code: 'identity_domain_verified', text: 'Gemini did not recognise X.' }, { code: 'identity_unchecked', text: 'Not checked.' }],
    warnings: ['Gemini did not recognise X.', 'Not checked.'],
    geminiCeilingReached: false,
    unansweredQuestions: 0,
    plannedQuestions: 8,
    tier: 'full',
  });
  assert.equal(notice, undefined);
});

test('D3: failed stages, the request limit and unanswered questions are "incomplete"; a skipped optional source and the fallback questions are not', () => {
  const notice = buildAuditNotice({
    notices: [
      { code: 'perception_unanalysed', text: 'Perception failed.' },
      { code: 'youtube_skipped_no_key', text: 'YouTube was skipped because no YouTube API key is configured.' },
      { code: 'questions_fallback', text: 'A standard set of questions was used.' },
    ],
    warnings: ['x'],
    geminiCeilingReached: true,
    unansweredQuestions: 1,
    plannedQuestions: 8,
    tier: 'full',
  });
  assert.ok(notice);
  assert.deepEqual(notice.items.map((i) => [i.code, i.group]), [
    ['gemini_ceiling', 'incomplete'],
    ['perception_unanalysed', 'incomplete'],
    ['youtube_skipped_no_key', 'optional_skipped'],
    ['questions_fallback', 'informational'],
    ['questions_unanswered', 'incomplete'],
  ]);
  assert.equal(notice.items[0].text, GEMINI_CEILING_NOTICE);
  assert.equal(notice.items[4].text, '1 of the 8 visibility questions got no usable answer from Gemini, so it is left out of the visibility score.');
});

test('D3: a valid answer that does not mention the brand is never listed; a clean full-depth audit has no notice', () => {
  assert.equal(buildAuditNotice({ notices: [], warnings: [], geminiCeilingReached: false, unansweredQuestions: 0, plannedQuestions: 8, tier: 'full' }), undefined);
});

test('D3: reduced or minimal depth is reported with its actual effects and never as a failure', () => {
  const reduced = buildAuditNotice({ notices: [], warnings: [], geminiCeilingReached: false, unansweredQuestions: 0, plannedQuestions: 8, tier: 'reduced' });
  assert.deepEqual(reduced, { items: [], depth: 'reduced' });
  assert.deepEqual(depthEffects('reduced'), ['Competitor sentiment was skipped.', "Gemini's claims about the brand were checked with one web search instead of two."]);
  assert.equal(depthEffects('minimal').length, 3);
  assert.deepEqual(depthEffects('full'), []);
});

test('D3: an audit started before warning codes existed gets one generic line, not a guess at its kind', () => {
  const notice = buildAuditNotice({ warnings: ['Some old warning.'], geminiCeilingReached: false, unansweredQuestions: 0, plannedQuestions: 8, tier: 'full' });
  assert.deepEqual(notice?.items, [{ code: 'unclassified', group: 'incomplete', text: UNCLASSIFIED_NOTICE }]);
});

test('D3: every stage warning in the code passes a code (none is left unclassified)', () => {
  const files = ['perception', 'website', 'synthesis', 'youtube', 'competitors', 'audience-search', 'brand-profile', 'questions', 'claim-check'];
  for (const file of files) {
    const source = readFileSync(new URL(`../lib/audit/stages/${file}.ts`, import.meta.url), 'utf8');
    const calls = source.split('ctx.warn(').slice(1);
    for (const call of calls) {
      const args = call.slice(0, call.indexOf(');'));
      assert.match(args, /, '[a-z_]+'$/, `${file}.ts: ctx.warn(${args.slice(0, 40)}...) passes a code`);
    }
  }
});

// ---------------------------------------------------------------------------------------------------------------
// D4: N1, N3, N5 and dated allowedTiers
// ---------------------------------------------------------------------------------------------------------------

const theme = (label: string, ids: string[], quoteId: string, quote: string): Theme =>
  ({ label, summary: label, evidenceIds: ids, quote: { evidenceId: quoteId, text: quote }, itemCount: ids.length, sourceCount: ids.length, scope: 'brand' }) as Theme;
const SHIPPING = theme('Slow shipping', ['D1', 'D2', 'D3'], 'D2', 'my order took three weeks to arrive');
const BREAKOUTS = theme('Breakouts', ['D4', 'D5', 'D3'], 'D3', 'it broke me out badly');

test('N1/N3: a finding about one complaint shows that theme\'s verified quote, and never another theme\'s', () => {
  // About shipping: cites D1, D2 and D3. D3 is also the quote source of the breakouts theme.
  const passages = complaintPassagesFor([SHIPPING, BREAKOUTS], ['D1', 'D2', 'D3']);
  assert.deepEqual([...passages], [['D2', 'my order took three weeks to arrive']]);
  assert.ok(!passages.has('D3'), 'the breakouts quote is not shown under a shipping finding');
});

test('N1: a tie between themes, or no shared evidence, shows no excerpt at all', () => {
  assert.equal(complaintPassagesFor([SHIPPING, BREAKOUTS], ['D3']).size, 0, 'D3 belongs to both themes equally');
  assert.equal(complaintPassagesFor([SHIPPING, BREAKOUTS], ['D9']).size, 0);
  assert.equal(complaintPassagesFor([], ['D1']).size, 0);
});

test('N1: the matching theme\'s quote is shown only when the finding cites the item it comes from', () => {
  assert.equal(complaintPassagesFor([SHIPPING], ['D1', 'D3']).size, 0, 'shipping is matched, but its quote item D2 is not cited');
});

test('N5: "drugstores" and "drug stores" read as budget wording, like "drugstore"', () => {
  assert.equal(claimedPriceTier('Sold in drugstores everywhere.', 'pricing'), 'budget');
  assert.equal(claimedPriceTier('A favourite of drug stores nationwide.', 'pricing'), 'budget');
  assert.equal(claimedPriceTier('A drugstore staple.', 'pricing'), 'budget');
  assert.equal(claimedPriceTier('Sold in stores everywhere.', 'pricing'), null, '"stores" alone is not a price word');
});

test('allowedTiers: the depth pace follows Pacific days and the real 800-credit default, on fixed dates', () => {
  const saved = { ceiling: process.env.TAVILY_MONTHLY_CREDIT_CEILING, daily: process.env.DAILY_SCAN_LIMIT, tz: process.env.QUOTA_TIMEZONE };
  delete process.env.TAVILY_MONTHLY_CREDIT_CEILING; // the real default, 800
  delete process.env.QUOTA_TIMEZONE; // the real default, Pacific
  process.env.DAILY_SCAN_LIMIT = '3';
  try {
    // 15 Nov 2026, noon Pacific: 16 days left, 800 / 48 = 16 credits per audit, so every depth is allowed.
    assert.deepEqual(allowedTiers(0, new Date('2026-11-15T20:00:00Z')), ['full', 'reduced', 'minimal']);
    // A full audit needs 10 credits since format 12 (the "best of" list search), so the dates below changed with it.
    // 1 Dec 2026, noon Pacific: 31 days left, 800 / 93 = 8, below the 10 a full audit needs by the slot rule. The even
    // pace (25 Dec 2026) still allows it: nothing spent, and today's even share is 800 / 31 = 25.8 credits.
    assert.deepEqual(allowedTiers(0, new Date('2026-12-01T20:00:00Z')), ['full', 'reduced', 'minimal']);
    // Same day, 20 credits already spent: 30 would pass today's 25.8, and 780 / 93 = 8, so no full depth.
    assert.deepEqual(allowedTiers(20, new Date('2026-12-01T20:00:00Z')), ['reduced', 'minimal']);
    // 6 Dec 2026 05:00 UTC is still 5 Dec in Pacific time: the even share is 800 x 5 / 31 = 129, so 125 spent leaves no
    // room for 10. (Counting UTC days would give 6 days and 154, wrongly allowing full depth.)
    assert.deepEqual(allowedTiers(125, new Date('2026-12-06T05:00:00Z')), ['reduced', 'minimal']);
    // Later that day in Pacific time (6 Dec, noon): the even share is 154, so full depth is allowed again.
    assert.deepEqual(allowedTiers(125, new Date('2026-12-06T20:00:00Z')), ['full', 'reduced', 'minimal']);
    // Nearly all of the 800 used: the pace drops below every depth and only "minimal" is offered.
    assert.deepEqual(allowedTiers(795, new Date('2026-12-15T20:00:00Z')), ['minimal']);
  } finally {
    for (const [key, value] of [['TAVILY_MONTHLY_CREDIT_CEILING', saved.ceiling], ['DAILY_SCAN_LIMIT', saved.daily], ['QUOTA_TIMEZONE', saved.tz]] as const) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

// ---------------------------------------------------------------------------------------------------------------
// Format 11 and the variance disclosure
// ---------------------------------------------------------------------------------------------------------------

test('format 11 (now 13): the constants, and every earlier format from 2 still readable', () => {
  assert.equal(REPORT_FORMAT_VERSION, 13, 'Part 2 moved new reports to format 12, the Our Place fixes to format 13');
  assert.deepEqual([...READABLE_REPORT_VERSIONS], [13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
});

test('variance: the approved Option 2 text, word for word, used on the score cards and in Sources and methodology', () => {
  assert.equal(
    VARIANCE_DISCLOSURE,
    "Each score is an estimate from a single audit. Each audit retrieves its own sample of web pages and receives fresh AI-generated answers, so the evidence behind a score can differ from one run to the next. Content gap can be especially sensitive, because it depends on which of the brand's pages a search happens to return. A difference between two audits, even a large one, does not on its own show that the brand has changed.",
  );
  for (const file of ['ScoreCards', 'SourcesAndMethod']) {
    const source = readFileSync(new URL(`../components/report/${file}.tsx`, import.meta.url), 'utf8');
    assert.match(source, /VARIANCE_DISCLOSURE/, `${file} uses the shared disclosure`);
    assert.doesNotMatch(source, /a few points/, `${file} no longer says "a few points"`);
  }
});

// ---------------------------------------------------------------------------------------------------------------
// One whole simulated audit: D1 end to end, D3 codes from real stages, N4 claim types through runClaimCheck
// ---------------------------------------------------------------------------------------------------------------

let shim: Shim;
let state: MockState;
let restoreFetch: () => void;
const realLog = console.log;

before(async () => {
  shim = await startShim(6399, 6);
  await shim.flush();
  process.env.UPSTASH_REDIS_REST_URL = shim.url;
  process.env.UPSTASH_REDIS_REST_TOKEN = shim.token;
  process.env.GEMINI_API_KEY = 'made-up-gemini-value-for-tests-0001';
  process.env.SI_VISITOR_HASH_KEY = 'made-up-visitor-hash-key-for-tests-0001-a1b2c3';
  process.env.TAVILY_API_KEY = 'made-up-tavily-value-for-tests-0002';
  delete process.env.YOUTUBE_API_KEY; // YouTube is optional: its absence must be "skipped", not a failure
  process.env.DAILY_SCAN_LIMIT = '3';
  // Test-only budget so the full depth is reachable on any date (as in tests/pipeline.test.ts).
  process.env.TAVILY_MONTHLY_CREDIT_CEILING = '10000';
  process.env.PER_VISITOR_DAILY_LIMIT = '5';
  delete process.env.GEMINI_RPM;
  delete process.env.GEMINI_RPD;
  state = newMockState();
  restoreFetch = installMockFetch(state, shim.url);
  console.log = () => {};
});
after(async () => {
  console.log = realLog;
  restoreFetch();
  await shim.close();
});

async function auditGlowwell(): Promise<Report> {
  resetGeminiFeatureMemory();
  const parsed = validateAuditInput({ brand: 'Glowwell', category: 'skincare' });
  if (!parsed.ok) throw new Error(parsed.message);
  const started = await startAudit(parsed.value, '203.0.113.60');
  assert.equal(started.body.status, 'started');
  if (started.body.status !== 'started') throw new Error('not started');
  for (let calls = 1; calls <= 120; calls += 1) {
    const snapshot = await advanceJob(started.body.id);
    assert.ok(snapshot);
    if (snapshot.waitSeconds) await shim.raw('DEL', 'si:gemini:cooldown');
    if (snapshot.status === 'complete' || snapshot.status === 'failed') break;
  }
  const report = await loadReport(started.body.id);
  assert.ok(report, 'the audit finished and its report was saved');
  return report as Report;
}

let report: Report;

test('whole audit: runs to a format 13 report under the simulated services', async () => {
  state.failQuestionContaining = 'gift set'; // question 8 (the brand-specific gift question) never gets an answer
  state.profileClaims = [
    { text: 'Glowwell is sold in luxury department stores', type: 'availability', polarity: 'neutral' },
    { text: 'Glowwell is a luxury brand with luxury prices', type: 'pricing', polarity: 'neutral' },
  ];
  state.supportAllClaims = true;
  report = await auditGlowwell();
  assert.equal(report.version, 13);
});

// Since format 12 the anti-aging question is q3 (one of the 3 generic questions) and the sensitive-skin one is q4.
test('whole audit D1: the anti-aging question is left out on the brand\'s explicit statement, quoted with its page', () => {
  const excluded = report.contentGap.detail.excluded.find((e) => e.questionId === 'q3');
  assert.deepEqual(excluded && [excluded.kind, excluded.quote, excluded.sourceUrl], ['product_range', 'We do not make anti-aging treatments.', 'https://www.glowwell.com/pages/faq']);
  assert.equal(excluded?.reason, 'glowwell.com states: "We do not make anti-aging treatments."');
  const row = report.visibility.detail.rows.find((r) => r.questionId === 'q3');
  assert.equal(row?.state, 'excluded');
  assert.match(row?.question ?? '', /anti-aging/);
  // q4 was also called out of range (with no statement), but Gemini named the brand there, so it counts unmarked.
  assert.equal(report.visibility.detail.rows.find((r) => r.questionId === 'q4')?.state, 'counted');
  assert.equal(report.visibility.detail.rows.find((r) => r.questionId === 'q4')?.rangeVerdictNotUsed, undefined);
  assert.equal(report.visibility.detail.rangeVerdictsNotUsed, 0);
});

test('whole audit D3: the missing YouTube key is "optional skipped", the unanswered question is "incomplete", depth is full', () => {
  const notice = report.auditNotice;
  assert.ok(notice);
  assert.equal(notice.depth, 'full');
  const groups = Object.fromEntries(notice.items.map((i) => [i.code, i.group]));
  assert.equal(groups.youtube_skipped_no_key, 'optional_skipped');
  assert.equal(groups.questions_unanswered, 'incomplete');
  assert.ok(!notice.items.some((i) => i.code.startsWith('identity_')), 'a recognised brand has no identity notice');
  assert.ok(report.methodology.unavailable.includes('YouTube was skipped because no YouTube API key is configured.'), '"What was missing" still lists it');
});

test('N4 whole audit: runClaimCheck passes each claim\'s type to the price gate', () => {
  const byText = (text: string) => report.claims.find((c) => c.text === text);
  const availability = byText('Glowwell is sold in luxury department stores');
  const pricing = byText('Glowwell is a luxury brand with luxury prices');
  assert.ok(availability && pricing, 'both claims were checked');
  assert.equal(availability.verdict, 'supported', 'a shop description is not held to the price rule');
  assert.notEqual(pricing.verdict, 'supported', 'a pricing claim needs the price level in the quoted words');
  assert.match(pricing.note ?? '', /do not state the brand's price level/);
});

// PD-29 (25 Dec 2026): with 3 audits a day, a month where every slot is used every day stays inside the 800 credits,
// with no audit refused and none below the reduced depth. With 4, the month runs short.
function busiestMonth(dailyLimit: number, start: string, days: number): { spent: number; refused: number; tiers: Record<string, number> } {
  const saved = { ceiling: process.env.TAVILY_MONTHLY_CREDIT_CEILING, daily: process.env.DAILY_SCAN_LIMIT, tz: process.env.QUOTA_TIMEZONE };
  delete process.env.TAVILY_MONTHLY_CREDIT_CEILING;
  delete process.env.QUOTA_TIMEZONE;
  process.env.DAILY_SCAN_LIMIT = String(dailyLimit);
  const credits = { full: 10, reduced: 5, minimal: 3 } as const;
  let spent = 0;
  let refused = 0;
  const tiers: Record<string, number> = { full: 0, reduced: 0, minimal: 0 };
  try {
    for (let d = 0; d < days; d++) {
      const at = new Date(Date.parse(start) + d * 86_400_000);
      for (let a = 0; a < dailyLimit; a++) {
        // The RESERVE script takes the deepest allowed depth that still fits under the ceiling.
        const tier = allowedTiers(spent, at).find((t) => spent + credits[t] <= 800);
        if (!tier) refused += 1;
        else {
          spent += credits[tier];
          tiers[tier] += 1;
        }
      }
    }
  } finally {
    for (const [key, value] of [['TAVILY_MONTHLY_CREDIT_CEILING', saved.ceiling], ['DAILY_SCAN_LIMIT', saved.daily], ['QUOTA_TIMEZONE', saved.tz]] as const) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
  return { spent, refused, tiers };
}

test('a 3-a-day limit fits the 800-credit month even when every slot is used; 4 a day does not', () => {
  const three = busiestMonth(3, '2027-01-01T20:00:00Z', 31);
  assert.ok(three.spent <= 800, `spent ${three.spent}`);
  assert.equal(three.refused, 0);
  assert.equal(three.tiers.minimal, 0, JSON.stringify(three.tiers));
  assert.ok(three.tiers.full >= 62, `at least 2 full audits a day: ${JSON.stringify(three.tiers)}`);
  const four = busiestMonth(4, '2027-01-01T20:00:00Z', 31);
  assert.ok(four.refused > 0 || four.tiers.minimal > 0, JSON.stringify(four));
  // A quiet month (1 audit a day) keeps full depth throughout, at any limit.
  const saved = process.env.DAILY_SCAN_LIMIT;
  process.env.DAILY_SCAN_LIMIT = '3';
  try {
    for (let d = 0; d < 31; d++) assert.equal(allowedTiers(d * 10, new Date(Date.parse('2027-01-01T20:00:00Z') + d * 86_400_000))[0], 'full');
  } finally {
    if (saved === undefined) delete process.env.DAILY_SCAN_LIMIT;
    else process.env.DAILY_SCAN_LIMIT = saved;
  }
});

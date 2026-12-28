// End-to-end engine test: a whole audit, start to finished report.
// Redis and the Lua scripts are REAL. Gemini, Tavily and YouTube are SIMULATED with canned
// responses shaped like the documented APIs (see tests/helpers/mock-apis.ts).
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import test, { after, before } from 'node:test';
import { advanceJob, startAudit } from '../lib/audit/pipeline';
import { loadReport } from '../lib/cache/reports';
import { rivalCountProblems } from '../lib/report/pages';
import { resetGeminiFeatureMemory } from '../lib/clients/gemini';
import { getNumber } from '../lib/clients/redis';
import { USER_MESSAGES } from '../lib/config';
import { redact } from '../lib/log';
import { reservationState } from '../lib/quota/reservations';
import type { JobSnapshot, Report, StartResponse } from '../lib/types';
import { validateAuditInput } from '../lib/validation/input';
import { installMockFetch, newMockState, type MockState } from './helpers/mock-apis';
import { startShim, type Shim } from './helpers/upstash-shim';

let shim: Shim;
let state: MockState;
let restoreFetch: () => void;
const logged: string[] = [];
const realLog = console.log;

before(async () => {
  shim = await startShim(6399, 2);
  await shim.flush();
  process.env.UPSTASH_REDIS_REST_URL = shim.url;
  process.env.UPSTASH_REDIS_REST_TOKEN = shim.token;
  process.env.GEMINI_API_KEY = 'made-up-gemini-value-for-tests-0001';
  process.env.SI_VISITOR_HASH_KEY = 'made-up-visitor-hash-key-for-tests-0001-a1b2c3';
  process.env.TAVILY_API_KEY = 'made-up-tavily-value-for-tests-0002';
  process.env.YOUTUBE_API_KEY = 'made-up-youtube-value-for-tests-0003';
  process.env.DAILY_SCAN_LIMIT = '3';
  // The research depth is paced over the days left in the (Pacific) month: with the default 800-credit ceiling,
  // 800 / (31 days x 3 audits) is below the 9 credits a full audit needs, so on the 1st and 2nd of a 31-day month
  // these audits ran at a reduced depth and the test failed. This test-only budget keeps the full depth
  // reachable on any date (10,000 / (31 x 10) >= 9). It changes nothing in the app or in Production.
  process.env.TAVILY_MONTHLY_CREDIT_CEILING = '10000';
  process.env.PER_VISITOR_DAILY_LIMIT = '1';
  delete process.env.GEMINI_RPM;
  delete process.env.GEMINI_RPD;
  state = newMockState();
  restoreFetch = installMockFetch(state, shim.url);
  console.log = (...args: unknown[]) => {
    logged.push(args.map(String).join(' '));
  };
});
after(async () => {
  console.log = realLog;
  restoreFetch();
  await shim.close();
});

function input(brand: string) {
  const parsed = validateAuditInput({ brand, category: 'skincare' });
  if (!parsed.ok) throw new Error(parsed.message);
  return parsed.value;
}

async function runToEnd(id: string): Promise<{ last: JobSnapshot; calls: number; waits: string[] }> {
  const waits: string[] = [];
  for (let calls = 1; calls <= 120; calls += 1) {
    const snapshot = await advanceJob(id);
    assert.ok(snapshot, 'the audit should exist');
    if (snapshot.waitSeconds && snapshot.waitReason) {
      waits.push(snapshot.waitReason);
      await shim.raw('DEL', 'si:gemini:cooldown'); // skip the real-time wait in tests
    }
    if (snapshot.status === 'complete' || snapshot.status === 'failed') return { last: snapshot, calls, waits };
  }
  throw new Error('the audit did not finish');
}

let firstId = '';
let report: Report;

test('a full audit runs stage by stage to a finished report', async () => {
  resetGeminiFeatureMemory();
  state.rejectJsonSchemaOnce = true; // the API rejects the newest JSON field once
  state.rateLimitOnce = true; // and returns one per-minute rate limit
  state.failQuestionContaining = 'gift set'; // and never answers question 8 (the gift question, brand-specific)

  const started = await startAudit(input('Glowwell'), '203.0.113.9');
  assert.equal(started.body.status, 'started');
  if (started.body.status !== 'started') return;
  firstId = started.body.id;

  const { last, calls, waits } = await runToEnd(firstId);
  assert.equal(last.status, 'complete', last.error ?? 'the audit did not complete');
  assert.ok(calls >= 11, 'one stage per request');
  assert.ok(last.stages.every((s) => s.state === 'done'));
  assert.ok(waits.includes('Gemini asked us to slow down'), 'the rate limit became a visible wait, not a failure');

  const loaded = await loadReport(firstId);
  assert.ok(loaded);
  report = loaded as Report;
  // Optional: save this report so the page-render check can display a report the engine produced.
  if (process.env.SI_DUMP_REPORT) writeFileSync(process.env.SI_DUMP_REPORT, JSON.stringify(report));
  assert.equal(report.model, 'gemini-3.5-flash-lite', 'the model name comes from what the API reported');
  assert.equal(report.methodology.modelConfigured, 'gemini-3.5-flash-lite');
  assert.ok(report.methodology.modelNote.includes('free tier'));
  assert.equal(report.version, 13);
  // Format 12: 3 generic questions from the bank and 5 brand-specific ones from the profile, each with its kind and reason.
  assert.deepEqual(report.answers.map((a) => a.questionId), ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8']);
  assert.ok(report.questionPlan, 'how the questions were chosen is in the report');
  assert.equal(report.questionPlan?.market, 'US English');
  assert.ok(report.questionPlan?.notAsked.some((n) => n.text.includes('luxury') && n.reason.includes('outside the masstige tier')), 'the luxury question is not asked of a masstige brand, and the report says why');
  assert.ok(report.questionPlan?.notAsked.some((n) => n.text.includes('acne') && n.reason.includes('does not list')), 'nor a need the profile never mentions');
});

test('visibility: failed answers are missing data, range exclusions need evidence', () => {
  const d = report.visibility.detail;
  assert.equal(d.planned, 8);
  assert.equal(d.failed, 1, 'question 8 never got an answer');
  assert.equal(d.excluded, 1, 'only q3 (anti-aging) is excluded');
  assert.equal(d.counted, 6);
  assert.equal(d.rows.find((r) => r.questionId === 'q8')?.state, 'no_answer');
  assert.equal(d.rows.find((r) => r.questionId === 'q3')?.state, 'excluded');
  assert.equal(d.rows.find((r) => r.questionId === 'q4')?.state, 'counted', 'the brand was named there, so it cannot be excluded');
  assert.equal(d.rows.find((r) => r.questionId === 'q5')?.state, 'counted', 'a brand-specific comparison question weighs both price levels, so the price rule does not leave it out');
  assert.deepEqual(d.rows.find((r) => r.questionId === 'q7')?.placement, { kind: 'recommended', position: 3 }, 'a listed brand absent from the answer text is ignored');
  // credits: q1 2nd 0.85, q2 0, q4 1st 1.00, q5 0, q6 named 0.20, q7 3rd 0.70 = 2.75 over 6
  assert.equal(d.creditSum, 2.75);
  assert.deepEqual(report.visibility.metric.status === 'scored' && [report.visibility.metric.score, report.visibility.metric.confidence], [46, 'medium']);
});

test('perception: raw and weighted counts, verified themes, sponsorship disclosed', () => {
  const p = report.perception;
  const d = p.detail;
  assert.equal(d.itemsRetrieved, 18, '6 threads + 4 pages + 2 videos + 6 comments (brand site, Instagram, spam and off-topic items dropped)');
  assert.deepEqual({ positive: d.raw.positive, mixed: d.raw.mixed, negative: d.raw.negative, counted: d.raw.counted }, { positive: 9, mixed: 4, negative: 3, counted: 16 });
  assert.equal(d.raw.neutral, 1);
  assert.equal(d.raw.irrelevant, 1);
  assert.deepEqual(d.weighted, { positive: 7.5, mixed: 3, negative: 3, total: 13.5 });
  // 16 counted opinions: a small sample, so low confidence (under 20 since 25 Dec 2026, Adyasha Chakra).
  assert.deepEqual(p.metric.status === 'scored' && [p.metric.score, p.metric.confidence], [67, 'low']);
  assert.equal(d.uniqueDomains.length, 5);
  assert.deepEqual(d.sourceTypes, ['customer', 'creator', 'publication']);
  assert.deepEqual(p.praise.map((t) => t.label), ['Gentle on skin'], 'a theme with one source is dropped');
  assert.deepEqual(p.praise[0].evidenceIds, ['D1', 'D4']);
  assert.ok(p.praise[0].quote, 'a quote found in its source is kept');
  assert.deepEqual([p.praise[0].itemCount, p.praise[0].sourceCount], [2, 2], 'reach is counted in code, not taken from the model');
  assert.deepEqual([p.praise[0].scope, p.praise[0].product], ['product', 'oat cleanser'], 'the product is named in the evidence');
  assert.deepEqual(p.complaints[0].evidenceIds, ['D2', 'C2'], 'an id that does not exist is removed');
  assert.equal(p.complaints[0].quote, undefined, 'a quote not found in its source is removed');
  assert.deepEqual([p.complaints[0].sourceCount, p.complaints[0].scope, p.complaints[0].product], [2, 'unclear', undefined], 'a product the evidence never names is not kept');
  assert.deepEqual(
    [p.complaints[1].label, p.complaints[1].summary],
    ['Reported experience 2', 'Reported in 2 independent sources, in their own words. See the sources listed here.'],
    'a complaint worded as a cause or a brand-wide verdict is replaced by a plain count',
  );
  // Opinions, individual comments and unique sources are three different counts.
  assert.deepEqual(d.sample.read, { discussions: 6, reviews: 4, videos: 2, comments: 6 });
  assert.deepEqual(d.sample.counted, { discussions: 5, reviews: 3, videos: 2, comments: 6 });
  assert.equal(d.sample.read.comments + d.sample.read.discussions + d.sample.read.reviews + d.sample.read.videos, d.itemsRetrieved);
  assert.ok(d.uniqueSources < d.raw.counted, 'several opinions share a source');
  assert.equal(d.sourcesAboutBrand, 11);
  assert.deepEqual(p.advocacy.map((a) => a.evidenceId), ['D1'], 'a negative item cannot be advocacy');
  const sponsored = new Map(d.sponsoredItems.map((s) => [s.evidenceId, s.signals]));
  assert.ok(sponsored.get('V1')?.includes('YouTube paid-promotion flag'));
  assert.ok(sponsored.has('R1'), 'an affiliate notice in a review is disclosed');
  assert.ok(!report.evidence.some((e) => e.domain.includes('instagram')), 'social platforms are never used');
  assert.ok(!JSON.stringify(report).includes('Should Not Be Stored'), 'comment author names are not kept');
});

test('content gap: relevance check, verified quotes, downgrade when a quote cannot be found', () => {
  const g = report.contentGap;
  assert.equal(g.detail.domain, 'glowwell.com');
  assert.equal(g.detail.pagesRead, 6, 'a too-short page and a page from another domain are not counted');
  // q3 (anti-aging): the brand's FAQ explicitly says it does not make anti-aging treatments. The luxury question is not
  // asked at all since format 12 (outside the masstige tier), so the price rule has nothing to leave out.
  assert.deepEqual(g.detail.excluded.map((e) => [e.questionId, e.kind]), [['q3', 'product_range']]);
  assert.equal(g.detail.excluded[0].quote, 'We do not make anti-aging treatments.');
  // The price position is still read from two independent sources, with the price words quoted.
  assert.deepEqual([g.detail.pricePosition?.tier, g.detail.pricePosition?.origin], ['budget', 'independent_source']);
  assert.equal(g.detail.pricePosition?.evidenceId, 'R2', 'the claimed "premium" from the site had no price word in its quote and was rejected');
  assert.deepEqual(g.detail.productLines.map((l) => l.name), ['Cleansers', 'Moisturisers', 'Sunscreen'], 'a product line with an unverifiable quote is dropped');
  const byId = new Map(g.detail.checklist.map((c) => [c.id, c]));
  // Format 12: the site is checked against the 9 questions a skincare brand's own site should answer, plus 2 concerns.
  assert.equal(g.detail.checklist.length, 11, '9 site questions + 2 customer concerns');
  assert.ok(g.detail.checklist.every((c) => c.source === 'site_question' || c.source === 'customer_concern'), 'the shopper questions are not the site checklist');
  assert.equal(byId.get('s1')?.text, 'What ingredients are in the products, and what does each do?');
  assert.deepEqual([byId.get('s1')?.level, byId.get('s1')?.relevance], ['clear', 'brand_wide'], 'a fact about the whole brand answers a question about the brand');
  assert.deepEqual([byId.get('s2')?.level, byId.get('s2')?.downgraded], ['none', true], 'a quote that cannot be found on the page is downgraded');
  assert.equal(byId.get('c1')?.source, 'customer_concern');
  // No verdict came back for s4: it is left out of the score (a missing answer is not proof the site fails to address it), flagged and reported.
  assert.deepEqual([byId.get('s4')?.level, byId.get('s4')?.unanswered], ['none', true]);
  assert.equal(byId.get('s6')?.unanswered, undefined, 'an explicit verdict is not a missing verdict');
  assert.ok(report.warnings.some((w) => w.includes('returned no verdict for 1 of the 11 checklist items') && w.includes('left out of the content gap score')));
  // ...and the runtime log says how many verdicts were asked for, how many came back and which were missing.
  const coverageLine = logged.find((line) => line.includes('"event":"site_coverage"'));
  assert.ok(coverageLine, 'the site-analysis step logs its verdict counts');
  assert.deepEqual(
    (({ asked, returned, missing }) => ({ asked, returned, missing }))(JSON.parse(coverageLine) as { asked: number; returned: number; missing: string }),
    { asked: 11, returned: 10, missing: 's4' },
  );
  // Patch 3: two independent domains (a review title and an article) state the price tier.
  assert.equal(g.detail.priceSupport?.status, 'established');
  assert.equal(g.detail.priceSupport?.sources.length, 2);
  // Patch 3: a verdict whose link to the question is not confirmed, and evidence about a different product.
  assert.deepEqual([byId.get('s6')?.level, byId.get('s6')?.relevance], ['none', 'uncertain'], 'the model said "clear" but not how the quote relates to the question');
  assert.deepEqual([byId.get('c2')?.level, byId.get('c2')?.relevance, byId.get('c2')?.evidenceAbout], ['none', 'different_product', 'sunscreen'], 'a sunscreen quote does not answer a cleanser concern');
  assert.equal(byId.get('c2')?.quote, undefined, 'the unrelated quote is not shown as support');
  // Patch 6: a question of fact ("how long does shipping take?") is not a claim question, so it is not marked as a brand claim.
  assert.equal(byId.get('c1')?.brandClaim, undefined);
  assert.deepEqual([byId.get('s7')?.level, byId.get('s7')?.brandClaim], ['clear', undefined], 'a site question about sustainability asks for facts, not a claim');
  assert.ok(report.warnings.some((w) => w.includes('could not be tied to the question')), 'the uncertain item is reported');
  const loggedCoverage = JSON.parse(coverageLine) as { different: string; uncertain: string };
  assert.deepEqual([loggedCoverage.different, loggedCoverage.uncertain], ['c2', 's6'], 'ids only, never page text');
  // Product range: three lines confirmed, one candidate that could not be, and the real page count.
  assert.deepEqual([g.detail.productRange?.status, g.detail.productRange?.linesIdentified, g.detail.productRange?.unverified, g.detail.productRange?.pagesRead], ['identified', 3, 1, 6]);
  // Left out of the score (s4: no verdict, s6: not tied to the question). Assessed: s1 s7 clear (0), c1 partial (0.5),
  // s2 s3 s5 s8 s9 c2 not addressed (6) -> 6.5 / 9 = 72. Same formula as before.
  // Six pages is "medium" at most (high needs 12+ pages); two items were left out, so it drops to "low".
  assert.deepEqual(g.metric.status === 'scored' && [g.metric.score, g.metric.confidence], [72, 'low']);
  assert.ok(g.metric.status === 'scored' && g.metric.confidenceReason.includes('2 of the 11 checklist items could not be assessed'));
  assert.equal(g.detail.points, 6.5);
});

test('claims: a verdict stands only when its quote is found in the source', () => {
  assert.equal(report.claims.length, 3);
  assert.equal(report.claims[0].type, 'availability', 'the most checkable claim is checked first');
  assert.equal(report.claims[0].verdict, 'supported');
  assert.ok(report.claims[0].url);
  assert.equal(report.claims[1].verdict, 'unverified', 'a fabricated quote cannot contradict anything');
});

test('insights and fixes without traceable evidence are discarded', () => {
  assert.deepEqual(report.disconnect.disagreements.map((d) => [d.title, d.audienceSourceCount]), [['Shipping', 1]]);
  const checks = new Map(report.betweenTheLines.map((c) => [c.id, c]));
  assert.equal(report.betweenTheLines.length, 7);
  assert.equal(checks.get('signature_claim')?.status, 'observed', 'a competitor is named first for the signature claim');
  assert.equal(checks.get('signature_claim')?.strength, 'established');

  // Positioning against complaints: found by going through every complaint theme, then graded in code.
  const tension = checks.get('positioning_contradiction');
  assert.equal(tension?.status, 'observed');
  assert.deepEqual([tension?.strength, tension?.statusLabel], ['tentative', 'Potential tension, limited evidence'], 'two sources are not a verified contradiction');
  assert.ok(tension?.observed?.includes('potential tension, not a verified contradiction'));
  assert.ok(tension?.observed?.includes('2 independent sources (customers or reviewers)'));
  assert.deepEqual(tension?.evidence.map((e) => e.id), ['S1', 'D2', 'C2'], 'the statement page and the complaint evidence, nothing invented');
  assert.ok(tension?.evidence[0].label.startsWith('Brand site states: "'), 'the exact statement from the site is shown, not just a page title');
  assert.ok((tension?.evidence[0].quote ?? '') !== '', 'with the words found on the page');
  assert.ok(!tension?.observed?.includes('names no exact statement'), 'a reading that points at no exact statement is not used');
  assert.ok(!tension?.whyItMatters?.match(/trust|sales|conversion/i), 'no commercial claim in the interpretation');

  // Range recognition is counted from the product list Gemini gave when asked what the brand sells.
  // The simulated comparison step also proposed its own reading of this pattern: that reading is ignored.
  const range = checks.get('narrow_range');
  assert.deepEqual([range?.status, range?.basis, range?.statusLabel], ['not_observed', 'computed', undefined]);
  assert.ok(range?.observed?.includes("Gemini's list: asked what Glowwell sells, Gemini named 2 product types."));
  assert.ok(range?.observed?.includes("The site's range: 3 product lines were found on the pages read from glowwell.com"));
  assert.equal(range?.evidence[0].label, "Gemini's list (what the model says Glowwell sells; not checked against the site): Cleansers, Moisturisers");
  assert.deepEqual(range?.evidence.slice(1).map((e) => e.label), ['Found on glowwell.com: Cleansers', 'Found on glowwell.com: Moisturisers', 'Found on glowwell.com: Sunscreen']);
  assert.ok(!JSON.stringify(range).includes('Caps reach'), "the model's own reading of the range is not used");

  assert.equal(checks.get('complaint_as_fact')?.status, 'not_observed', 'an insight citing only the model is not accepted');
  assert.equal(checks.get('volume_vs_visibility')?.status, 'not_observed');

  // Presence in sources does not show which sources Gemini relies on.
  const footprint = checks.get('source_footprint');
  assert.equal(footprint?.status, 'cannot_assess');
  assert.ok(footprint?.reason?.includes('cannot tell which sources Gemini relies on'));
  assert.equal(footprint?.evidence.length, 3);
  assert.ok(footprint?.evidence.every((e) => e.label.startsWith('Measured: ')));
  for (const check of report.betweenTheLines) {
    if (check.status === 'observed') assert.ok(check.evidence.length >= 2, `${check.id} must show its evidence`);
  }
  // Format 12: a fix must rest on two or more independent sources (Gemini answers do not count; the brand's own pages
  // count as one). Two model fixes pass; the one resting only on Gemini and the one resting only on two site pages do not.
  // No model fix answers AI visibility, and the list check found the brand on 1 of 4 list pages from 3 sites, so one
  // fix is written in code from the list check, after the model's fixes.
  assert.deepEqual(report.fixes.map((f) => f.priority), [1, 2, 3]);
  assert.deepEqual(
    report.fixes.map((f) => f.evidenceBase),
    ["1 independent source (customers or reviewers), 1 page of the brand's own site", "1 independent source (customers or reviewers), 1 Gemini answer, 1 page of the brand's own site", '4 pages from 3 other web sources'],
    'the evidence behind each recommendation is counted in code',
  );
  assert.ok(!report.fixes.some((f) => f.action.startsWith('Describe the cleanser')), 'Gemini is not an independent source');
  assert.ok(!report.fixes.some((f) => f.action.startsWith('Link the cleanser page')), "two pages of the brand's own site are one source");
  // The strategist's fields are stored; a metric that names a business result is dropped.
  assert.deepEqual([report.fixes[0].finding, report.fixes[0].where, report.fixes[0].metric, report.fixes[0].nextAuditCheck], ['Perception', 'The FAQ and the delivery page', undefined, 'The next audit counts the sources that report slow delivery.']);
  const listFix = report.fixes[2];
  assert.equal(listFix.action, "Seek coverage in the third-party lists that show up for 'best good-value oat cleansers 2026': Glowwell appears in 1 of the 4 pages found.".replace('2026', String(new Date().getUTCFullYear())));
  assert.deepEqual([listFix.finding, listFix.effort, listFix.evidenceIds], ['AI visibility', 'Medium', ['L1', 'L2', 'L3', 'L4']]);
  assert.equal(listFix.expectedImpact, 'If more of these lists name the brand, Gemini may name it more often in a later audit.');
  for (const id of listFix.evidenceIds) assert.ok(report.evidence.some((e) => e.id === id && e.kind === 'list_source'), `${id} is in the report's evidence`);
  // The model overclaimed on purpose in the simulated answers. None of it reaches the report.
  assert.ok(report.fixes[0].why.startsWith('The explanation written for this recommendation claimed more than the evidence shows'), 'a cause or outcome in "why" is not displayed');
  assert.ok(report.fixes[0].expectedImpact.startsWith('If this is done, a later audit could show'), 'a promised result becomes a neutral hypothesis');
  assert.ok(report.fixes[1].expectedImpact.startsWith('If the range is explained'), 'a properly worded hypothesis is kept as written');
  // The model's own counts of sources are removed: the report shows the count the code made.
  assert.equal(report.fixes[1].why, 'Gemini names one product.');
  assert.equal(report.disconnect.disagreements[0].audienceSays, 'Delivery is slow.');
  assert.equal(report.disconnect.disagreements[0].audienceSourceCount, 1, 'the model said three; the cited evidence comes from one source');
  assert.equal(report.disconnect.disagreements[0].implication, '', 'a predicted business outcome is removed');
  assert.ok(!/churn|trust|conversion|loyalty|sales/i.test(JSON.stringify([report.fixes, report.disconnect.disagreements])));
  assert.ok(report.fixesNote?.includes('Only 3'));
  assert.ok(!report.fixes.some((f) => f.action.includes('courier')), 'an action that asserts a cause or a business result is left out');
  assert.equal(report.disconnect.status, 'assessed');
  assert.equal(report.disconnect.direction, 'ai_under', 'perception 67 vs visibility 46: people rate it better than Gemini recommends it');
  assert.equal(report.disconnect.gap, 46 - 67);
  assert.equal(report.overallConfidence.status, 'stated');
});

test('competitors: visibility from the same questions; nothing invented', () => {
  const rows = report.competitors.rows;
  // Alba Dermics and Mirelle share Glowwell's masstige tier (direct); Verano Labs is mass, one tier away (indirect, after them).
  assert.deepEqual(rows.map((r) => r.name), ['Glowwell', 'Alba Dermics', 'Mirelle', 'Verano Labs']);
  for (const row of rows.slice(1)) {
    assert.equal(row.visibility.status, 'scored');
    assert.equal(row.contentCoverage.status, 'not_measured');
    assert.ok(row.sentiment.status === 'scored' || row.sentiment.status === 'insufficient');
  }
  // Format 13, like with like (Our Place fixes, 26 Dec 2026): the brand's row is scored from its own review pages only,
  // the same kind of source as each rival's one search, and its full perception score stays on the perception page.
  assert.equal(report.competitors.sentimentBasis, 'review_pages');
  const own = rows[0];
  const reviewIds = new Set(report.evidence.filter((e) => e.kind === 'review' && !e.competitor).map((e) => e.id));
  assert.ok(reviewIds.size > 0);
  assert.ok(own.sentimentSample <= reviewIds.size, 'only review pages are counted in the table row');
  assert.ok(own.sentimentSample < report.perception.detail.raw.counted, 'fewer than the full perception count, which also reads Reddit and YouTube');
  if (own.sentiment.status === 'scored') assert.match(own.sentiment.confidenceReason, /^From review pages only/);
  // Each rival's sentiment search used the brand's own review words, and the rivals Gemini named most were searched.
  const reviewQuery = state.tavilyQueries.find((q) => q.startsWith('Glowwell skincare'))!;
  const words = reviewQuery.replace(/^Glowwell skincare /, '');
  const rivalQueries = state.tavilyQueries.filter((x) => /^(Alba Dermics|Mirelle|Verano Labs) /.test(x));
  assert.equal(rivalQueries.length, 3, 'three rival searches');
  for (const q of rivalQueries) assert.equal(q.replace(/^(Alba Dermics|Mirelle|Verano Labs) skincare /, ''), words);
  // Every count of a rival agrees: the table, the reason and the share of voice.
  assert.deepEqual(rivalCountProblems(report), []);
  for (const row of rows.slice(1)) assert.match(row.reason ?? '', /named in \d+ of \d+ counted Gemini answers|not named in this audit's counted Gemini answers/);
});

test('AI visibility diagnosis: hypotheses worked out in code, each citing evidence from this audit', () => {
  const d = report.visibilityDiagnosis;
  assert.ok(d, 'visibility 46 is below 50, and reasons rest on evidence');
  assert.deepEqual(d.reasons.map((r) => r.id), ['best_of_lists', 'site_answers', 'question_fit']);
  assert.deepEqual(d.listCheck && [d.listCheck.pages, d.listCheck.naming], [4, 1]);
  const lists = d.reasons[0];
  assert.match(lists.text, /^Glowwell appears in 1 of the 4 "best of" pages found for 'best good-value oat cleansers \d{4}'\./);
  assert.match(d.reasons[1].text, /answer or touch on 3 of 11 questions a shopper may ask/);
  assert.match(d.reasons[2].text, /named Glowwell in 1 of 2 generic questions and 3 of 4 brand-specific questions/, "q3 is excluded and q8 was not answered, so neither is counted");
  // Each reason is a hypothesis: nothing is stated as a cause.
  for (const r of d.reasons) assert.match(r.text, /may|possible/);
  // Every cited id is in this audit: list pages and site pages in the report's evidence, answer ids among the answers.
  const evidenceIds = new Set(report.evidence.map((e) => e.id));
  const answerIds = new Set(report.answers.map((a) => a.id));
  for (const r of d.reasons) for (const id of r.evidenceIds) assert.ok(evidenceIds.has(id) || answerIds.has(id), `${r.id} cites ${id}, which is not in this audit`);
  // Perception rests on 11 independent sources and 5 Reddit threads, so "few reviews" is not offered.
  assert.ok(!d.reasons.some((r) => r.id === 'few_reviews'));
});

test('credits: every search is accounted for and unused credits are returned', async () => {
  const m = report.methodology;
  // Format 12: full depth is 10 credits, the tenth for the "best of" list search.
  assert.equal(m.searches.length, 10);
  assert.ok(m.searches.some((x) => x.purpose.includes('"best of" lists')), 'the list search is accounted for');
  assert.equal(m.tavilyCreditsUsed, 10);
  assert.equal(state.tavilyCalls, 10, 'no search was repeated across retries');
  const resv = await reservationState(firstId);
  assert.deepEqual(resv, { reserved: 10, spent: 10, state: 'settled' });
  const monthKeys = (await shim.raw('KEYS', 'si:tavily:20*')) as string[];
  assert.equal(await getNumber(monthKeys[0]), 10);
  assert.equal(m.questions.failed, 1);
  assert.equal(m.youtube.videos, 2);
  assert.equal(m.youtube.comments, 6);
  assert.ok(m.youtube.note?.includes('turned off'));
});

test('keys travel only in headers and never reach the logs', () => {
  assert.ok(state.seenAuthHeaders.every((h) => h.length > 0));
  const allLogs = logged.join('\n');
  assert.ok(allLogs.includes('audit_complete'));
  for (const secret of [process.env.GEMINI_API_KEY, process.env.TAVILY_API_KEY, process.env.YOUTUBE_API_KEY, process.env.UPSTASH_REDIS_REST_TOKEN]) {
    assert.ok(secret && !allLogs.includes(secret), 'a secret appeared in the logs');
  }
  assert.ok(!allLogs.includes('Glowwell oat cleanser is the gentlest'), 'API response content must not be logged');
  // Key-shaped strings are assembled here so this file never contains anything that looks like a real key.
  const googleShaped = `${'AI'}${'za'}${'x'.repeat(35)}`;
  const tavilyShaped = `${'tv'}${'ly-'}${'y'.repeat(32)}`;
  assert.equal(
    redact(`a ${process.env.YOUTUBE_API_KEY} b ${googleShaped} c Bearer abc.def d ${tavilyShaped} e https://x.test/v?key=${'z'.repeat(20)}&part=id`),
    'a [redacted] b [redacted] c [redacted] d [redacted] e https://x.test/v?key=[redacted]&part=id',
  );
});

/** A refused start, with the reset time it now carries checked separately (PD-29). */
function refused(body: StartResponse, code: string, message: string, resetIn: 'day' | 'month'): void {
  assert.equal(body.status, 'error');
  if (body.status !== 'error') return;
  const { resetAt, ...rest } = body;
  assert.deepEqual(rest, { status: 'error', code, message });
  const wait = Date.parse(resetAt ?? '') - Date.now();
  assert.ok(wait > 0 && wait <= (resetIn === 'day' ? 25 : 32 * 24) * 3_600_000, `resetAt ${resetAt} is the next ${resetIn}`);
}

test('repeat requests are offered the saved report; limits and duplicates are enforced', async () => {
  const again = await startAudit(input('glowwell'), '198.51.100.1');
  const saved = await loadReport(firstId);
  assert.deepEqual(again.body, { status: 'cached', id: firstId, createdAt: saved?.createdAt }, 'same brand + category within 7 days costs nothing');

  // "Run a fresh audit" skips the saved report and meets the normal limits: this visitor has used today's audit.
  const freshRefused = await startAudit(input('glowwell'), '203.0.113.9', { fresh: true });
  refused(freshRefused.body, 'visitor_limit', USER_MESSAGES.visitorLimit, 'day');

  const sameVisitor = await startAudit(input('Brand Two'), '203.0.113.9');
  refused(sameVisitor.body, 'visitor_limit', USER_MESSAGES.visitorLimit, 'day');

  const second = await startAudit(input('Brand Two'), '198.51.100.2');
  assert.equal(second.body.status, 'started');
  const duplicate = await startAudit(input('brand two'), '198.51.100.3');
  assert.equal(duplicate.body.status, 'in_progress', 'a second request for a brand already running joins it');
  if (second.body.status === 'started' && duplicate.body.status === 'in_progress') assert.equal(duplicate.body.id, second.body.id);

  // Tavily's own limit is hit during the second audit: it stops with a plain explanation.
  state.tavilyQuotaExhausted = true;
  if (second.body.status !== 'started') return;
  const stopped = await runToEnd(second.body.id);
  assert.equal(stopped.last.status, 'failed');
  assert.equal(stopped.last.error, USER_MESSAGES.monthlyLimit);
  const resv = await reservationState(second.body.id);
  assert.equal(resv?.state, 'settled');
  assert.equal(resv?.spent, 0, 'a search the provider refused is not charged to the budget');
  const blocked = await startAudit(input('Brand Three'), '198.51.100.4');
  refused(blocked.body, 'monthly_limit', USER_MESSAGES.monthlyLimit, 'month');
});

test('YouTube being unavailable does not stop an audit', async () => {
  state.tavilyQuotaExhausted = false;
  await shim.raw('DEL', ...((await shim.raw('KEYS', 'si:tavily:exhausted:*')) as string[]));
  state.youtubeQuotaExhausted = true;
  state.failQuestionContaining = null;
  const started = await startAudit(input('Glowwell Two'), '198.51.100.5');
  assert.equal(started.body.status, 'started', JSON.stringify(started.body));
  if (started.body.status !== 'started') return;
  const { last } = await runToEnd(started.body.id);
  assert.equal(last.status, 'complete', last.error ?? 'the audit did not complete');
  assert.ok(last.warnings.some((w) => w.includes('YouTube')));
  const loaded = await loadReport(started.body.id);
  assert.equal(loaded?.methodology.youtube.status, 'unavailable');
  assert.ok(loaded?.methodology.unavailable.some((w) => w.includes('YouTube')));
});

test('the daily limit refuses the next audit with the agreed message', async () => {
  // Three slots were configured. Used so far: Glowwell, Glowwell Two (Brand Two was refunded: nothing was spent).
  const third = await startAudit(input('Brand Four'), '198.51.100.6');
  assert.equal(third.body.status, 'started');
  const fourth = await startAudit(input('Brand Five'), '198.51.100.7');
  refused(fourth.body, 'daily_limit', USER_MESSAGES.dailyLimit, 'day');
  assert.equal(fourth.httpStatus, 429);
  // A fresh audit of a saved brand counts toward the daily limit like any other.
  const freshFull = await startAudit(input('glowwell'), '198.51.100.8', { fresh: true });
  refused(freshFull.body, 'daily_limit', USER_MESSAGES.dailyLimit, 'day');
});

// V1.2 N1 follow-up: the "positioning contradicts experience" check shows, as an excerpt, only the verified quote of
// the complaint theme the tension is about, chosen the same way as for "complaint as fact" (complaintPassagesFor):
// the theme sharing the most evidence with the finding; a tie or no shared evidence shows no excerpt. Before this
// change the check used one map of every complaint theme's quote, so a tension about one complaint could show the
// words of another. Whole reports are built from simulated audit data. No network and no storage.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import type { AudienceData, JobData, JobMeta, LabelsData, SiteAnalysisData, SynthesisData } from '../lib/audit/job';
import { QUESTION_BANK } from '../lib/audit/questions';
import { READABLE_REPORT_VERSIONS, REPORT_FORMAT_VERSION } from '../lib/config';
import { complaintPassagesFor } from '../lib/evidence/themes';
import { buildReport } from '../lib/report/build';
import type { BetweenLinesCheck, EvidenceItem, GeminiAnswer, Report, SitePage, Theme } from '../lib/types';

const BRAND = 'Northwind Skin';
const SITE = 'northwind-skin.example';
const STATEMENT = 'Every order ships within two days.';
const PAGE: SitePage = {
  id: 'S1',
  url: `https://${SITE}/shipping`,
  title: 'Shipping',
  // Padded so the page counts as readable (at least 200 characters).
  text: `${STATEMENT} We pack every parcel by hand in our studio and send tracking details by email as soon as it leaves, so you always know where your skincare is and when it will arrive at your door.`,
  section: 'help',
};

const audienceItem = (id: string, text: string): EvidenceItem => ({
  id,
  kind: 'review',
  url: `https://reviews.example/${id.toLowerCase()}`,
  domain: 'reviews.example',
  title: `Review ${id}`,
  text,
  sourceUrl: `https://reviews.example/${id.toLowerCase()}`,
});
const ITEMS: EvidenceItem[] = [
  audienceItem('D1', 'Shipping was slow, nearly a month.'),
  audienceItem('D2', 'My order took three weeks to arrive.'),
  audienceItem('D3', 'Late parcel, and it broke me out badly.'),
  audienceItem('D4', 'The serum gave me breakouts.'),
  audienceItem('D5', 'Breakouts after a week of use.'),
  audienceItem('D6', 'The pump stopped working.'),
  audienceItem('D7', 'Pump broke in a fortnight.'),
];

const theme = (label: string, ids: string[], quoteId: string, quote: string): Theme =>
  ({ label, summary: label, evidenceIds: ids, quote: { evidenceId: quoteId, text: quote }, itemCount: ids.length, sourceCount: ids.length, scope: 'brand' }) as Theme;
const SHIPPING = theme('Slow shipping', ['D1', 'D2', 'D3'], 'D2', 'My order took three weeks to arrive.');
const BREAKOUTS = theme('Breakouts', ['D4', 'D5', 'D3'], 'D3', 'it broke me out badly');
const PUMPS = theme('Pumps break', ['D6', 'D7'], 'D7', 'Pump broke in a fortnight.');

function meta(): JobMeta {
  return {
    id: 'fixturen1positioning0001',
    brand: BRAND,
    brandCasing: 'typed',
    brandKey: 'northwind skin',
    categoryId: 'skincare',
    categoryLabel: 'Skincare',
    categoryNoun: 'skincare',
    categoryPlural: 'skincare brands',
    cacheKey: 'skincare:northwind skin',
    tier: 'full',
    status: 'running',
    stageIndex: 10,
    notes: {},
    warnings: [],
    attempts: {},
    createdAt: '2026-12-05T12:00:00.000Z',
    updatedAt: '2026-12-05T12:01:00.000Z',
    model: 'gemini-3.5-flash-lite',
    keys: { day: 'd', visitor: 'v', month: 'm', resv: 'r' },
    geminiRequests: 18,
    creditsSpent: 9,
    searches: [],
  } as JobMeta;
}

interface Options {
  complaints: Theme[];
  /** The audience ids the positioning tension cites (the statement page S1 is added in front). */
  tensionIds?: string[];
  /** The ids a "complaint as fact" finding cites, if one is recorded. */
  complaintAsFactIds?: string[];
}

function data({ complaints, tensionIds, complaintAsFactIds }: Options): JobData {
  const questions = QUESTION_BANK.skincare;
  const answers: GeminiAnswer[] = questions.map((q, i) => ({
    id: `G${i + 1}`,
    questionId: q.id,
    question: q.text,
    intent: q.intent,
    status: 'answered',
    answer: i === 0 ? `${BRAND} is known for slow shipping. I would suggest CeraVe.` : 'I would suggest CeraVe.',
    recommendations: [{ brand: 'CeraVe', why: 'CeraVe is a sound choice.' }],
    alsoMentioned: i === 0 ? [{ brand: BRAND, stance: 'neutral' as const }] : [],
    model: 'gemini-3.5-flash-lite',
  }));
  const audience: AudienceData = { discussionsDone: true, reviewsDone: true, items: ITEMS, brandDomains: [] };
  const labels: LabelsData = {
    available: true,
    labels: ITEMS.map((item) => ({ id: item.id, relevant: true, sentiment: 'negative', voice: 'customer' }) as LabelsData['labels'][number]),
    praise: [],
    complaints,
    concerns: [],
    advocacy: [],
    creatorVsCustomer: '',
    droppedThemes: 0,
    pricePosition: null,
  };
  const ref = { pageId: 'S1', url: PAGE.url, quote: STATEMENT };
  const siteAnalysis: SiteAnalysisData = {
    available: true,
    productLines: [],
    positioning: [{ statement: STATEMENT, ref }],
    signatureClaim: null,
    relevance: [],
    coverage: [],
    pricePosition: null,
  };
  const insights: SynthesisData['insights'] = [];
  if (complaintAsFactIds) {
    insights.push({ pattern: 'complaint_as_fact', observed: 'Gemini states slow shipping as a fact about the brand.', whyItMatters: '', implication: '', evidenceIds: complaintAsFactIds });
  }
  if (tensionIds) {
    insights.push({
      pattern: 'positioning_contradiction',
      observed: 'The site promises shipping within two days, while some customers report waiting weeks.',
      whyItMatters: '',
      implication: '',
      evidenceIds: ['S1', ...tensionIds],
      siteStatement: { statement: STATEMENT, ref },
    });
  }
  const synthesis: SynthesisData = { phase: 'done', insightsAvailable: true, disagreements: [], insights, fixesAvailable: false, fixes: [] };
  return { questions, answers, audience, labels, site: { domain: SITE, pages: [PAGE], secondSearchDone: true }, siteAnalysis, synthesis };
}

function check(report: Report, id: BetweenLinesCheck['id']): BetweenLinesCheck {
  const found = report.betweenTheLines.find((c) => c.id === id);
  assert.ok(found, `the ${id} check is present`);
  return found;
}

/** The excerpts shown under the tension's audience items, as [id, quote] pairs (items without one are left out). */
function audienceQuotes(c: BetweenLinesCheck): [string, string][] {
  return c.evidence.filter((e) => e.id !== 'S1' && e.quote !== undefined).map((e) => [e.id, e.quote as string]);
}

const tension = (options: Options) => check(buildReport(meta(), data(options)), 'positioning_contradiction');

test('N1 positioning: a single matching theme shows its own verified quote, and other cited items no excerpt', () => {
  const c = tension({ complaints: [SHIPPING], tensionIds: SHIPPING.evidenceIds });
  assert.equal(c.status, 'observed');
  assert.deepEqual(c.evidence.map((e) => e.id), ['S1', 'D1', 'D2', 'D3']);
  assert.equal(c.evidence[0].quote, STATEMENT, "the brand site's verified statement keeps its quote");
  assert.deepEqual(audienceQuotes(c), [['D2', 'My order took three weeks to arrive.']]);
});

test('N1 positioning: with several themes, only the best-matching theme supplies a quote (shared evidence)', () => {
  // The tension is about shipping (D1, D2, D3). D3 is also the quote item of the breakouts theme: before the fix the
  // shared map showed "it broke me out badly" under a shipping tension.
  const c = tension({ complaints: [SHIPPING, BREAKOUTS, PUMPS], tensionIds: SHIPPING.evidenceIds });
  assert.deepEqual(audienceQuotes(c), [['D2', 'My order took three weeks to arrive.']]);
  const d3 = c.evidence.find((e) => e.id === 'D3');
  assert.ok(d3, 'D3 is still listed, as cited evidence');
  assert.equal(d3.quote, undefined, "the breakouts theme's quote is not shown under a shipping tension");
});

test('N1 positioning: two themes quoting the same item with different words never show the other theme\'s words', () => {
  // Both themes quote D3. The other theme is listed first, so the old first-wins map showed its text.
  const lateParcel = theme('Late parcels', ['D1', 'D2', 'D3'], 'D3', 'Late parcel');
  const c = tension({ complaints: [BREAKOUTS, lateParcel], tensionIds: lateParcel.evidenceIds });
  assert.deepEqual(audienceQuotes(c), [['D3', 'Late parcel']], "the matched theme's own words for D3");
  for (const entry of c.evidence) assert.notEqual(entry.quote, 'it broke me out badly');
});

test('N1 positioning: a tie between themes shows no excerpt, and nothing else about the finding changes', () => {
  // Shipping's items are all also in the wider theme, so both share the same number of cited items.
  const wider = theme('Delivery problems', ['D1', 'D2', 'D3', 'D6'], 'D1', 'Shipping was slow, nearly a month.');
  const tied = tension({ complaints: [SHIPPING, wider], tensionIds: SHIPPING.evidenceIds });
  const clear = tension({ complaints: [SHIPPING], tensionIds: SHIPPING.evidenceIds });
  assert.deepEqual(audienceQuotes(tied), [], 'no customer excerpt on a tie');
  assert.equal(tied.evidence[0].quote, STATEMENT, 'the site statement keeps its quote');
  // Status, grading, wording and the cited items are the same as in the clear case: only the excerpt differs.
  for (const key of ['status', 'strength', 'statusLabel', 'observed', 'whyItMatters', 'implication'] as const) {
    assert.deepEqual(tied[key], clear[key], key);
  }
  assert.deepEqual(tied.evidence.map((e) => e.id), clear.evidence.map((e) => e.id));
  // Three excerpts, all from one site: one independent source under the one counting rule (16 Dec 2026).
  assert.match(tied.observed ?? '', /3 excerpts from 1 independent source \(customers or reviewers\)/);
});

test('N1 positioning: a tension whose items match no complaint theme shows no excerpt and does not fail', () => {
  const c = tension({ complaints: [BREAKOUTS], tensionIds: ['D6', 'D7'] });
  assert.equal(c.status, 'observed');
  assert.deepEqual(c.evidence.map((e) => e.id), ['S1', 'D6', 'D7']);
  assert.deepEqual(audienceQuotes(c), []);
});

test('N1 positioning: unrelated themes contribute no excerpt', () => {
  const complaints = [SHIPPING, BREAKOUTS, PUMPS];
  // A tension citing pump items plus one shipping item: the pumps theme is the best match.
  const c = tension({ complaints, tensionIds: ['D6', 'D7', 'D2'] });
  assert.deepEqual(audienceQuotes(c), [['D7', 'Pump broke in a fortnight.']]);
  const otherQuotes = [SHIPPING, BREAKOUTS].map((t) => t.quote?.text);
  for (const entry of c.evidence) assert.ok(!otherQuotes.includes(entry.quote), `${entry.id} shows no other theme's quote`);
});

test('N1 positioning: the excerpts match complaintPassagesFor on the cited audience items', () => {
  const complaints = [BREAKOUTS, SHIPPING, PUMPS];
  for (const ids of [SHIPPING.evidenceIds, BREAKOUTS.evidenceIds, PUMPS.evidenceIds, ['D3'], ['D2', 'D3', 'D4']]) {
    const c = tension({ complaints, tensionIds: ids });
    assert.deepEqual(audienceQuotes(c), [...complaintPassagesFor(complaints, ids)], ids.join(','));
  }
});

test('N1: "complaint as fact" is unchanged by the positioning fix', () => {
  const report = buildReport(
    meta(),
    data({ complaints: [SHIPPING, BREAKOUTS, PUMPS], tensionIds: SHIPPING.evidenceIds, complaintAsFactIds: ['G1', ...SHIPPING.evidenceIds] }),
  );
  const fact = check(report, 'complaint_as_fact');
  assert.equal(fact.status, 'observed');
  assert.deepEqual(fact.evidence.map((e) => e.id), ['G1', 'D1', 'D2', 'D3']);
  assert.deepEqual(
    fact.evidence.filter((e) => e.id.startsWith('D') && e.quote !== undefined).map((e) => [e.id, e.quote]),
    [['D2', 'My order took three weeks to arrive.']],
  );
  assert.match(fact.evidence[0].quote ?? '', /slow shipping/, "Gemini's own answer keeps its excerpt");
});

test('N1: no report format change, and stored older reports keep their saved positioning evidence', () => {
  // N1 itself did not bump the format (it was 11 then); Part 2 later moved new reports to format 12.
  assert.equal(REPORT_FORMAT_VERSION, 13);
  assert.deepEqual([...READABLE_REPORT_VERSIONS], [13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
  // Reports are built once when an audit finishes and are shown from what was saved. The format-10 fixture keeps the
  // positioning evidence it was saved with.
  const stored = JSON.parse(readFileSync(new URL('./fixtures/report-format-10.json', import.meta.url), 'utf8')) as Report;
  assert.equal(stored.version, 10);
  const saved = check(stored, 'positioning_contradiction');
  assert.deepEqual(saved.evidence.map((e) => [e.id, e.quote !== undefined]), [['S1', true], ['D2', false], ['C2', false]]);
  const source = readFileSync(new URL('../lib/report/build.ts', import.meta.url), 'utf8');
  assert.ok(!/complaintPassages\b(?!For)/.test(source), 'the shared all-themes passage map is gone');
});

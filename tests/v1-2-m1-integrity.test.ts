// V1.2 M1 integrity fixes, checked against unit cases and against an anonymised excerpt of the Production audit that
// showed the problems (Sulwhasoo, Skincare, audit 091e2b65eff65f99ba4ca611). No network and no storage.
//   D1  a praise or complaint theme keeps only evidence whose own sentiment fits it, and its counts follow suit
//   D2  "between the lines" shows a quote under a retrieved item only when that passage was verified for the finding
//   D3  the price-claim gate applies to statements about the brand's own price level, not to the shops it is sold in
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import type { AudienceData, JobData, JobMeta, LabelsData, SiteAnalysisData, SynthesisData } from '../lib/audit/job';
import { QUESTION_BANK } from '../lib/audit/questions';
import { claimedPriceTier, priceQuoteDecides } from '../lib/evidence/price';
import { sentimentFitsTheme, validateThemes, type ThemeContext } from '../lib/evidence/themes';
import { buildReport } from '../lib/report/build';
import { computeCore } from '../lib/report/core';
import { buildEvidenceIndex } from '../lib/report/digest';
import type { EvidenceItem, EvidenceLabel, GeminiAnswer, SitePage } from '../lib/types';
import type { LabelsOutput } from '../lib/validation/model-output';

type RawTheme = LabelsOutput['praise_themes'][number];

interface Fixture {
  brand: string;
  categoryLabel: string;
  items: EvidenceItem[];
  labels: EvidenceLabel[];
  storedThemes: { praise: RawTheme[]; complaint: RawTheme[] };
  positioning: { evidenceIds: string[]; siteStatement: { statement: string; pageId: string } };
  claim: { id: string; text: string; type: string; storedNote: string };
}

const fixture = JSON.parse(readFileSync(new URL('./fixtures/sulwhasoo-091e2b65-m1.json', import.meta.url), 'utf8')) as Fixture;

function context(items: EvidenceItem[], labels: EvidenceLabel[]): ThemeContext {
  return { byId: new Map(items.map((i) => [i.id, i])), labelById: new Map(labels.map((l) => [l.id, l])) };
}

function item(id: string, text: string, source = `https://example.org/${id}`): EvidenceItem {
  return { id, kind: 'review', url: source, domain: 'example.org', title: `Review ${id}`, text, sourceUrl: source };
}

function label(id: string, sentiment: EvidenceLabel['sentiment'], relevant = true): EvidenceLabel {
  return { id, relevant, voice: 'customer', sentiment };
}

function theme(evidence: string[], quoteId = '', quote = '', name = 'A theme'): RawTheme {
  return { label: name, summary: 'Some people say this.', evidence_ids: evidence, quote_evidence_id: quoteId, quote_text: quote, scope: 'brand_overall', product: '' };
}

// ---------- D1: theme evidence must fit the theme's sentiment ----------

test('D1: which sentiments can support which theme', () => {
  assert.equal(sentimentFitsTheme('negative', 'complaint'), true);
  assert.equal(sentimentFitsTheme('mixed', 'complaint'), true);
  assert.equal(sentimentFitsTheme('positive', 'complaint'), false);
  assert.equal(sentimentFitsTheme('neutral', 'complaint'), false);
  assert.equal(sentimentFitsTheme('positive', 'praise'), true);
  assert.equal(sentimentFitsTheme('mixed', 'praise'), true);
  assert.equal(sentimentFitsTheme('negative', 'praise'), false);
  assert.equal(sentimentFitsTheme('neutral', 'praise'), false);
  assert.equal(sentimentFitsTheme(undefined, 'praise'), false);
});

test('D1: a complaint theme drops a positive item and recounts its sources', () => {
  const items = [item('A', 'It feels sticky all day.'), item('B', 'Very tacky on my skin.'), item('C', 'Never sticky, absorbs fast.')];
  const ctx = context(items, [label('A', 'negative'), label('B', 'mixed'), label('C', 'positive')]);
  const { themes, dropped } = validateThemes([theme(['A', 'B', 'C'], 'A', 'It feels sticky all day.')], 'complaint', ctx);
  assert.equal(dropped, 0);
  assert.equal(themes.length, 1);
  assert.deepEqual(themes[0].evidenceIds, ['A', 'B']);
  assert.equal(themes[0].itemCount, 2);
  assert.equal(themes[0].sourceCount, 2);
  assert.deepEqual(themes[0].quote, { evidenceId: 'A', text: 'It feels sticky all day.' });
});

test('D1: a theme left with fewer than two fitting items is dropped', () => {
  const items = [item('A', 'It feels sticky all day.'), item('C', 'Never sticky, absorbs fast.'), item('D', 'Lovely, no stickiness.')];
  const ctx = context(items, [label('A', 'negative'), label('C', 'positive'), label('D', 'positive')]);
  const { themes, dropped } = validateThemes([theme(['A', 'C', 'D'])], 'complaint', ctx);
  assert.equal(themes.length, 0);
  assert.equal(dropped, 1);
});

test('D1: a praise theme drops a negative item', () => {
  const items = [item('A', 'Glowing skin.'), item('B', 'My skin glows.'), item('C', 'Broke me out badly.')];
  const ctx = context(items, [label('A', 'positive'), label('B', 'positive'), label('C', 'negative')]);
  const { themes } = validateThemes([theme(['A', 'B', 'C'])], 'praise', ctx);
  assert.deepEqual(themes[0].evidenceIds, ['A', 'B']);
  assert.equal(themes[0].sourceCount, 2);
});

test('D1: neutral or irrelevant items still support nothing', () => {
  const items = [item('A', 'Sticky.'), item('B', 'Tacky.'), item('C', 'It is a serum.'), item('E', 'Sticky too.')];
  const ctx = context(items, [label('A', 'negative'), label('B', 'negative'), label('C', 'neutral'), label('E', 'negative', false)]);
  const { themes } = validateThemes([theme(['A', 'B', 'C', 'E'])], 'complaint', ctx);
  assert.deepEqual(themes[0].evidenceIds, ['A', 'B']);
});

test('D1: a theme quote taken from an item that does not support the theme is not shown', () => {
  const items = [item('A', 'It feels sticky all day.'), item('B', 'Very tacky on my skin.'), item('C', 'Never sticky, absorbs fast.')];
  const ctx = context(items, [label('A', 'negative'), label('B', 'negative'), label('C', 'positive')]);
  const { themes } = validateThemes([theme(['A', 'B', 'C'], 'C', 'Never sticky, absorbs fast.')], 'complaint', ctx);
  assert.equal(themes.length, 1);
  assert.equal(themes[0].quote, undefined);
});

test('D1: two excerpts from one thread still count as one source', () => {
  const thread = 'https://www.reddit.com/r/x/comments/1';
  const items = [item('A', 'Sticky.', thread), item('B', 'So sticky.', thread), item('C', 'Tacky.')];
  const ctx = context(items, [label('A', 'negative'), label('B', 'negative'), label('C', 'negative')]);
  const { themes } = validateThemes([theme(['A', 'B', 'C'])], 'complaint', ctx);
  assert.equal(themes[0].itemCount, 3);
  assert.equal(themes[0].sourceCount, 2);
});

test('D1 replay (Sulwhasoo): the sticky-texture complaint no longer cites the review that says "without a sticky after-feel"', () => {
  const ctx = context(fixture.items, fixture.labels);
  const r1 = fixture.items.find((i) => i.id === 'R1');
  assert.ok(r1 && r1.text.includes('without a sticky after-feel'), 'fixture holds the counter-evidence');
  assert.equal(fixture.labels.find((l) => l.id === 'R1')?.sentiment, 'positive');

  const [stored] = fixture.storedThemes.complaint;
  assert.deepEqual(stored.evidence_ids, ['D4', 'R1', 'R3'], 'what V1.1 kept');

  const { themes } = validateThemes(fixture.storedThemes.complaint, 'complaint', ctx);
  assert.equal(themes.length, 1, 'the theme survives on the evidence that does support it');
  assert.equal(themes[0].label, 'Tacky or sticky texture');
  assert.deepEqual(themes[0].evidenceIds, ['D4', 'R3']);
  assert.equal(themes[0].sourceCount, 2, 'was 3 in the V1.1 report');
  assert.equal(themes[0].quote?.evidenceId, 'D4');
});

test('D1 replay (Sulwhasoo): the praise theme is unchanged (positive and mixed items only)', () => {
  const ctx = context(fixture.items, fixture.labels);
  const { themes } = validateThemes(fixture.storedThemes.praise, 'praise', ctx);
  assert.deepEqual(themes[0].evidenceIds, ['D2', 'D4', 'R1', 'R4', 'R5', 'R7']);
  assert.equal(themes[0].sourceCount, 6);
  assert.equal(themes[0].quote?.evidenceId, 'R4');
});

// ---------- D2: only verified passages are quoted under "between the lines" ----------

function sulwhasooMeta(): JobMeta {
  return {
    id: 'fixture091e2b65m1000000',
    brand: fixture.brand,
    brandCasing: 'typed',
    brandKey: 'sulwhasoo',
    categoryId: 'skincare',
    categoryLabel: fixture.categoryLabel,
    categoryNoun: 'skincare',
    categoryPlural: 'skincare brands',
    cacheKey: 'skincare:sulwhasoo',
    tier: 'full',
    status: 'running',
    stageIndex: 10,
    notes: {},
    warnings: [],
    attempts: {},
    createdAt: '2026-12-01T02:28:34.696Z',
    updatedAt: '2026-12-01T02:30:04.533Z',
    model: 'gemini-3.5-flash-lite',
    keys: { day: 'd', visitor: 'v', month: 'm', resv: 'r' },
    geminiRequests: 18,
    creditsSpent: 9,
    searches: [],
  };
}

const SITE_QUOTE = 'Experience our most-coveted luxury icons, time-tested rituals for radiant skin.';
const SITE_PAGE: SitePage = {
  id: 'S7',
  url: 'https://sulwhasoo.com/',
  title: 'Sulwhasoo Official Site',
  // Padded so the page counts as readable (at least 200 characters); the quoted sentence is the one from the audit.
  text: `${SITE_QUOTE} Discover ginseng-powered skincare rituals rooted in Korean heritage, with serums, creams and cleansers designed to work together as a routine for every season.`,
  section: 'home',
};

function sulwhasooData(positioningIds: string[], complaints: LabelsData['complaints']): JobData {
  const questions = QUESTION_BANK.skincare;
  const answers: GeminiAnswer[] = questions.map((q, i) => ({
    id: `G${i + 1}`,
    questionId: q.id,
    question: q.text,
    intent: q.intent,
    status: 'answered',
    answer: 'I would suggest CeraVe and Paula’s Choice.',
    recommendations: [
      { brand: 'CeraVe', why: 'CeraVe is a sound choice.' },
      { brand: "Paula's Choice", why: "Paula's Choice is a sound choice." },
    ],
    alsoMentioned: [],
    model: 'gemini-3.5-flash-lite',
  }));
  const audience: AudienceData = { discussionsDone: true, reviewsDone: true, items: fixture.items, brandDomains: [] };
  const ctx = context(fixture.items, fixture.labels);
  const labels: LabelsData = {
    available: true,
    labels: fixture.labels,
    praise: validateThemes(fixture.storedThemes.praise, 'praise', ctx).themes,
    complaints,
    concerns: [],
    advocacy: [],
    creatorVsCustomer: '',
    droppedThemes: 0,
    pricePosition: null,
  };
  const siteAnalysis: SiteAnalysisData = {
    available: true,
    productLines: [],
    positioning: [{ statement: fixture.positioning.siteStatement.statement, ref: { pageId: 'S7', url: SITE_PAGE.url, quote: SITE_QUOTE } }],
    signatureClaim: null,
    relevance: [],
    coverage: [],
    pricePosition: null,
  };
  const synthesis: SynthesisData = {
    phase: 'done',
    insightsAvailable: true,
    disagreements: [],
    insights: [
      {
        pattern: 'positioning_contradiction',
        observed: 'The site promises time-tested luxury icons for radiant skin, while some customers report sticky or tacky textures.',
        whyItMatters: '',
        implication: '',
        evidenceIds: positioningIds,
        siteStatement: { statement: fixture.positioning.siteStatement.statement, ref: { pageId: 'S7', url: SITE_PAGE.url, quote: SITE_QUOTE } },
      } as SynthesisData['insights'][number],
    ],
    fixesAvailable: false,
    fixes: [],
  };
  return { questions, answers, audience, labels, site: { domain: 'sulwhasoo.com', pages: [SITE_PAGE], secondSearchDone: true }, siteAnalysis, synthesis };
}

function positioningCheck(data: JobData) {
  const report = buildReport(sulwhasooMeta(), data);
  const check = report.betweenTheLines.find((c) => c.id === 'positioning_contradiction');
  assert.ok(check, 'the positioning check is present');
  return check;
}

test('D2: a retrieved item is shown without an excerpt unless a verified passage is passed', () => {
  const data = sulwhasooData(['S7', 'D4', 'R3'], validateThemes(fixture.storedThemes.complaint, 'complaint', context(fixture.items, fixture.labels)).themes);
  const index = buildEvidenceIndex(data, computeCore(sulwhasooMeta(), data));
  const bare = index.toInsight('R1');
  assert.ok(bare);
  assert.equal(bare.quote, undefined, 'no arbitrary excerpt');
  assert.equal(bare.url, 'https://thesoulofseoul.net/sulwhasoo-first-care-activating-serum-vi');
  assert.equal(index.toInsight('D4', 'DOES NOT go on smooth. It is tacky as')?.quote, 'DOES NOT go on smooth. It is tacky as');
  assert.equal(index.toInsight('D4', '   ')?.quote, undefined, 'an empty passage is no passage');
  // Gemini's own answers are the evidence themselves and keep their excerpt.
  assert.match(index.toInsight('G1')?.quote ?? '', /CeraVe/);
});

test('D2 replay (Sulwhasoo): the positioning tension quotes only the verified complaint passage', () => {
  const complaints = validateThemes(fixture.storedThemes.complaint, 'complaint', context(fixture.items, fixture.labels)).themes;
  const audienceIds = complaints[0].evidenceIds;
  const check = positioningCheck(sulwhasooData(['S7', ...audienceIds], complaints));
  assert.equal(check.status, 'observed');
  const ids = check.evidence.map((e) => e.id);
  assert.deepEqual(ids, ['S7', 'D4', 'R3']);
  assert.ok(!ids.includes('R1'), 'the counter-evidence is no longer cited');
  const byId = new Map(check.evidence.map((e) => [e.id, e]));
  assert.equal(byId.get('S7')?.quote, SITE_QUOTE, "the brand site's verified statement keeps its quote");
  assert.equal(byId.get('D4')?.quote, 'DOES NOT go on smooth. It is tacky as', "the complaint theme's verified quote");
  assert.equal(byId.get('R3')?.quote, undefined, 'no verified passage, so title and link only');
  assert.match(check.observed ?? '', /2 independent sources \(customers or reviewers\)/);
});

test('D2 replay (Sulwhasoo): even with the V1.1 evidence list, no unsupported excerpt is displayed', () => {
  // The stored V1.1 insight cited S7, D4, R1 and R3. Rendering it with the new code must not show R1's text.
  const storedComplaint = { ...validateThemes(fixture.storedThemes.complaint, 'complaint', context(fixture.items, fixture.labels)).themes[0] };
  const v11Complaint = { ...storedComplaint, evidenceIds: ['D4', 'R1', 'R3'], itemCount: 3, sourceCount: 3 };
  const check = positioningCheck(sulwhasooData(fixture.positioning.evidenceIds, [v11Complaint]));
  const shown = check.evidence.filter((e) => e.quote !== undefined).map((e) => e.id);
  assert.deepEqual(shown, ['S7', 'D4']);
  for (const entry of check.evidence) assert.ok(!(entry.quote ?? '').includes('without a sticky after-feel'));
});

// ---------- D3: the price gate is for price claims ----------

test('D3: price words describing the shops do not make a price claim', () => {
  assert.equal(claimedPriceTier('Products are sold globally in high-end department stores and specialty beauty retailers.', 'availability'), null);
  assert.equal(claimedPriceTier('Available at luxury retailers and premium beauty boutiques.'), null);
  assert.equal(claimedPriceTier('Sold in upscale department stores worldwide.', 'availability'), null);
  // The brand itself described by a price word is still a price claim.
  assert.equal(claimedPriceTier('Sulwhasoo is a high-end Korean skincare brand.', 'company'), 'premium');
  assert.equal(claimedPriceTier('An affordable brand sold in luxury department stores.', 'availability'), 'budget');
  // "Drugstore" is a price position, so this stays a price claim. (Since V1.2 M3, N5, the plural "drugstores" and
  // "drug stores" are matched too: see tests/v1-2-m3-product.test.ts.)
  assert.equal(claimedPriceTier('A drugstore staple sold everywhere.', 'availability'), 'budget');
  // Anything typed as pricing is read whole, retailer phrase included.
  assert.equal(claimedPriceTier('Sold in luxury department stores.', 'pricing'), 'premium');
});

test('D3 replay (Sulwhasoo): the department-store claim is not rejected for lacking a price quote', () => {
  const { text, type, storedNote } = fixture.claim;
  assert.match(storedNote, /price level/, 'what V1.1 said');
  assert.equal(type, 'availability');
  const quote = 'Sulwhasoo is sold in leading department stores and beauty retailers in more than 10 countries.';
  assert.equal(priceQuoteDecides(text, 'supported', quote, type), true);
  assert.equal(priceQuoteDecides(text, 'supported', quote), true, 'also without a type');
});

test('D3: genuine price claims keep strict verification', () => {
  // Supported needs the same tier in the quoted words; contradicted needs the opposite tier.
  assert.equal(priceQuoteDecides('Sulwhasoo is a luxury brand with a very high price point.', 'supported', 'Sulwhasoo is a Korean ginseng skincare brand.', 'pricing'), false);
  assert.equal(priceQuoteDecides('Sulwhasoo is a luxury brand with a very high price point.', 'supported', 'Luxury Skincare Brand Sulwhasoo Celebrates Korean Ginseng', 'pricing'), true);
  assert.equal(priceQuoteDecides('Sulwhasoo is a high-end brand.', 'supported', 'Sulwhasoo makes serums and creams.', 'company'), false);
  assert.equal(priceQuoteDecides('Sold in luxury department stores.', 'supported', 'Sold in department stores.', 'pricing'), false);
  assert.equal(priceQuoteDecides('A drugstore staple sold everywhere.', 'supported', 'Available at major retailers.', 'availability'), false);
  assert.equal(priceQuoteDecides('Cetaphil is an affordable brand.', 'contradicted', 'Cetaphil is sold as a luxury label in some markets', 'pricing'), true);
  assert.equal(priceQuoteDecides('Cetaphil is an affordable brand.', 'contradicted', 'prices have gone up a lot recently', 'pricing'), false);
});

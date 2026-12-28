// V1.2 M2 (clarity): E4 low-quality domains, E8 market disclosure, E3 YouTube video labels, E9 quota-reset wording and
// E6 the non-Latin brand-name message.
//
// The whole-audit tests run over SIMULATED services (tests/helpers/mock-apis.ts) with REAL Redis behind the Upstash
// REST shim. Nothing here contacts a real service. Every page and title is INVENTED.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test, { after, before, beforeEach, describe } from 'node:test';
import { resultsToEvidence } from '../lib/audit/evidence-builders';
import { advanceJob, startAudit } from '../lib/audit/pipeline';
import { loadReport } from '../lib/cache/reports';
import { resetGeminiFeatureMemory } from '../lib/clients/gemini';
import {
  GEMINI_AUDIT_REQUEST_CEILING,
  GEMINI_REQUESTS_PER_AUDIT,
  quotaResetPhrase,
  READABLE_REPORT_VERSIONS,
  REPORT_FORMAT_VERSION,
  USER_MESSAGES,
} from '../lib/config';
import { isLowQualityDomain, isSocialDomain, LOW_QUALITY_DOMAINS,
  MARKETPLACE_DOMAINS, OPEN_WEB_EXCLUDED_DOMAINS, SOCIAL_DOMAINS } from '../lib/evidence/normalize';
import { MARKET_DISCLOSURE } from '../lib/report/disclosures';
import { buildEvidenceIndex } from '../lib/report/digest';
import { EXAMPLE_REPORT } from '../lib/report/example-report';
import { youtubeVideoLabel } from '../lib/report/labels';
import type { JobSnapshot, Report } from '../lib/types';
import { NON_LATIN_BRAND_MESSAGE, validateAuditInput } from '../lib/validation/input';
import { installMockFetch, newMockState, type MockState } from './helpers/mock-apis';
import { startShim, type Shim } from './helpers/upstash-shim';

const APPROVED_LIST = ['scribd.com', 'slideshare.net', 'issuu.com', 'studocu.com', 'coursehero.com', 'yumpu.com', 'pdfcoffee.com', 'dokumen.pub'];

// =====================================================================================================
// 1. E4: the list and the domain check
// =====================================================================================================

describe('E4: low-quality domains', () => {
  test('the list is exactly the approved D-C list', () => {
    assert.deepEqual([...LOW_QUALITY_DOMAINS].sort(), [...APPROVED_LIST].sort());
  });

  test('the domain and its subdomains are matched; look-alikes and other sites are not', () => {
    for (const d of APPROVED_LIST) {
      assert.equal(isLowQualityDomain(d), true, d);
      assert.equal(isLowQualityDomain(`de.${d}`), true, `de.${d}`);
      assert.equal(isLowQualityDomain(`a.b.${d}`), true, `a.b.${d}`);
    }
    for (const d of ['notscribd.com', 'scribd.com.example.net', 'myslideshare.net', 'issuu.co', 'reddit.com', 'youtube.com', 'academyart.edu', 'example.edu', 'skinjournal.example.net', '']) {
      assert.equal(isLowQualityDomain(d), false, d);
    }
  });

  test('social platforms stay excluded, unchanged, and Reddit and YouTube are not added to the shared list', () => {
    assert.deepEqual(SOCIAL_DOMAINS, ['instagram.com', 'tiktok.com', 'facebook.com', 'x.com', 'twitter.com', 'pinterest.com', 'linkedin.com', 'threads.net', 'snapchat.com']);
    // Marketplaces were added beside the approved D-C list, which is unchanged (Brightland audit, 28 Dec 2026).
    assert.deepEqual(OPEN_WEB_EXCLUDED_DOMAINS, [...SOCIAL_DOMAINS, ...LOW_QUALITY_DOMAINS, ...MARKETPLACE_DOMAINS]);
    assert.equal(OPEN_WEB_EXCLUDED_DOMAINS.includes('reddit.com'), false);
    assert.equal(OPEN_WEB_EXCLUDED_DOMAINS.includes('youtube.com'), false);
    // Tavily documents a maximum of 150 excluded domains; the longest request adds reddit, youtube and the brand site.
    assert.ok(OPEN_WEB_EXCLUDED_DOMAINS.length + 3 <= 150);
  });

  test('post-filter: a result from an excluded domain or subdomain is dropped; other sites are kept', () => {
    const text = 'Glowwell oat cleanser has been gentle on my sensitive skin for months and I would buy it again without hesitation.';
    const items = resultsToEvidence({
      results: [
        { title: 'Glowwell marketing plan', url: 'https://www.scribd.com/document/1/glowwell', content: text, score: 0.9, rawContent: null },
        { title: 'Glowwell plan (German mirror)', url: 'https://de.scribd.com/document/2/glowwell', content: text, score: 0.9, rawContent: null },
        { title: 'Glowwell deck', url: 'https://es.slideshare.net/x/glowwell', content: text, score: 0.9, rawContent: null },
        { title: 'Glowwell essay', url: 'https://www.coursehero.com/file/3/glowwell', content: text, score: 0.9, rawContent: null },
        { title: 'Glowwell on Instagram', url: 'https://www.instagram.com/p/glowwell', content: text, score: 0.9, rawContent: null },
        { title: 'Glowwell review', url: 'https://skinjournal.example.net/glowwell', content: text, score: 0.9, rawContent: null },
        { title: 'Glowwell student show', url: 'https://www.example.edu/show/glowwell', content: text, score: 0.9, rawContent: null },
      ],
      kind: 'review',
      prefix: 'R',
      brand: 'Glowwell',
      startIndex: 0,
      seenUrls: new Set<string>(),
    });
    assert.deepEqual(
      items.map((i) => i.domain),
      ['skinjournal.example.net', 'example.edu'],
    );
  });
});

// =====================================================================================================
// 2. E4 + E8 + E3 in a whole simulated audit
// =====================================================================================================

describe('a whole audit (simulated services)', () => {
  let shim: Shim;
  let state: MockState;
  let restoreFetch: () => void;
  let realFetch: typeof fetch;
  const realLog = console.log;
  let visitor = 0;
  let inject = false;
  const tavilyBodies: Record<string, unknown>[] = [];

  const JUNK = [
    { title: 'Glowwell marketing plan', url: 'https://www.scribd.com/document/9/glowwell-plan', content: 'Glowwell marketing plan for a new market: Glowwell cleanser is gentle and affordable according to this uploaded plan.', score: 0.95, raw_content: null },
    { title: 'Glowwell slides', url: 'https://fr.slideshare.net/someone/glowwell-slides', content: 'Glowwell slides from a class project: the Glowwell cleanser is gentle and affordable and loved by customers everywhere.', score: 0.94, raw_content: null },
    { title: 'Glowwell essay', url: 'https://www.studocu.com/en/document/glowwell', content: 'Glowwell essay uploaded by a student: the Glowwell cleanser is gentle and affordable, say the customers in this essay.', score: 0.93, raw_content: null },
  ];

  before(async () => {
    shim = await startShim(6399, 5); // this file's own Redis database; no other test file uses it
    process.env.UPSTASH_REDIS_REST_URL = shim.url;
    process.env.UPSTASH_REDIS_REST_TOKEN = shim.token;
    process.env.GEMINI_API_KEY = 'made-up-gemini-value-for-tests-0001';
    process.env.SI_VISITOR_HASH_KEY = 'made-up-visitor-hash-key-for-tests-0001-a1b2c3';
    process.env.TAVILY_API_KEY = 'made-up-tavily-value-for-tests-0002';
    process.env.YOUTUBE_API_KEY = 'made-up-youtube-value-for-tests-0003';
    process.env.DAILY_SCAN_LIMIT = '10';
    // The research depth is paced over the days left in the (Pacific) month: with the default 800-credit ceiling and
    // this file's limit of 10 audits a day, 800 / (days left x 10) is below the 9 credits a full audit needs until the
    // last 8 days of the month, so this audit ran at a reduced depth and the test failed. This test-only budget keeps
    // the full depth reachable on any date (10,000 / (31 x 10) >= 9). It changes nothing in the app or in Production.
    process.env.TAVILY_MONTHLY_CREDIT_CEILING = '10000';
    process.env.PER_VISITOR_DAILY_LIMIT = '50';
    delete process.env.GEMINI_RPM;
    delete process.env.GEMINI_RPD;
    delete process.env.QUOTA_TIMEZONE;
    state = newMockState();
    restoreFetch = installMockFetch(state, shim.url);
    // Wrap the simulated services: record every Tavily request body, and (when asked) add low-quality pages to every
    // open-web result list, as if the search had returned them despite the exclusion.
    realFetch = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (!url.startsWith('https://api.tavily.com')) return realFetch(input, init);
      const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
      tavilyBodies.push(body);
      const response = await realFetch(input, init);
      if (!inject || body.include_domains !== undefined || response.status !== 200) return response;
      const parsed = (await response.json()) as { results: unknown[] };
      return new Response(JSON.stringify({ ...parsed, results: [...JUNK, ...parsed.results] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }) as typeof fetch;
    console.log = () => undefined;
  });
  after(async () => {
    console.log = realLog;
    globalThis.fetch = realFetch;
    restoreFetch();
    await shim.close();
  });
  beforeEach(async () => {
    await shim.flush();
    resetGeminiFeatureMemory();
    Object.assign(state, newMockState());
    tavilyBodies.length = 0;
  });

  async function runToEnd(id: string): Promise<JobSnapshot> {
    for (let calls = 1; calls <= 150; calls += 1) {
      const snapshot = await advanceJob(id);
      assert.ok(snapshot, 'the audit should exist');
      if (snapshot.waitSeconds) await shim.raw('DEL', 'si:gemini:cooldown');
      if (['complete', 'failed', 'identity_failed'].includes(snapshot.status)) return snapshot;
    }
    throw new Error('the audit did not finish');
  }

  async function audit(): Promise<Report> {
    const parsed = validateAuditInput({ brand: 'Glowwell', category: 'skincare' });
    if (!parsed.ok) throw new Error(parsed.message);
    visitor += 1;
    const started = await startAudit(parsed.value, `203.0.118.${visitor}`);
    if (started.body.status !== 'started') throw new Error(`not started: ${JSON.stringify(started.body)}`);
    const last = await runToEnd(started.body.id);
    assert.equal(last.status, 'complete');
    return (await loadReport(started.body.id)) as Report;
  }

  test('every open-web search excludes the list; the Reddit search is unchanged; no low-quality page becomes evidence', async () => {
    inject = true;
    const report = await audit();
    inject = false;

    const openWeb = tavilyBodies.filter((b) => b.include_domains === undefined);
    const purposes = report.methodology.searches.map((s) => s.purpose);
    // Reviews, at least one claim check and at least one competitor search all ran.
    assert.ok(purposes.includes('Independent reviews, forums and publications'));
    assert.ok(purposes.includes('Checking a statement Gemini made'));
    assert.ok(purposes.some((p) => p.startsWith('Competitor sentiment: ')));
    assert.ok(purposes.includes('Third-party "best of" lists for the hero product'), 'the format 12 list search ran, and is checked below with the others');
    assert.ok(openWeb.length >= 3);
    for (const body of openWeb) {
      const excluded = body.exclude_domains as string[];
      for (const d of [...SOCIAL_DOMAINS, ...LOW_QUALITY_DOMAINS]) assert.ok(excluded.includes(d), `${String(body.query)} should exclude ${d}`);
    }
    // Since format 12 the review search words follow the brand's tier (Glowwell is masstige: "review honest opinion").
    const reviews = openWeb.find((b) => String(b.query).includes('review honest opinion'));
    assert.ok(reviews);
    assert.ok((reviews.exclude_domains as string[]).includes('reddit.com'));
    assert.ok((reviews.exclude_domains as string[]).includes('youtube.com'));

    // The Reddit search: restricted to reddit.com, with no exclusion list, as before.
    const redditSearch = tavilyBodies.find((b) => Array.isArray(b.include_domains) && (b.include_domains as string[]).includes('reddit.com'));
    assert.ok(redditSearch);
    assert.equal(redditSearch.exclude_domains, undefined);

    // Post-filter: the injected pages (and their subdomains) are nowhere in the report's evidence.
    assert.equal(report.evidence.some((e) => isLowQualityDomain(e.domain)), false);
    assert.equal(JSON.stringify(report).includes('scribd.com/document/9'), false);
    // Relevant sources are kept: Reddit discussions and an ordinary review site.
    assert.ok(report.evidence.some((e) => e.kind === 'discussion' && e.domain === 'reddit.com'));
    assert.ok(report.evidence.some((e) => e.domain === 'skinjournal.example.net'));
    assert.equal(report.evidence.some((e) => isSocialDomain(e.domain)), false);

    // E8: the market is disclosed in the limitations. Format 12 (Part 2, 17 Dec 2026) states the market it assumes,
    // which replaces the earlier "no market was specified" line; older reports keep that line.
    assert.ok(report.methodology.limitations.some((l) => l.startsWith('Market assumed: US English.')));
    assert.ok(!report.methodology.limitations.includes(MARKET_DISCLOSURE));
    assert.equal(report.version, REPORT_FORMAT_VERSION);
  });

  test('no extra provider requests: the same audit makes the same Tavily and Gemini requests with or without junk results', async () => {
    const plain = await audit();
    const plainTavily = state.tavilyCalls;
    const plainGemini = state.generateCalls;
    await shim.flush();
    resetGeminiFeatureMemory();
    Object.assign(state, newMockState());
    inject = true;
    const withJunk = await audit();
    inject = false;
    assert.equal(state.tavilyCalls, plainTavily);
    assert.equal(state.generateCalls, plainGemini);
    assert.equal(withJunk.methodology.tavilyCreditsUsed, plain.methodology.tavilyCreditsUsed);
    assert.ok(plain.methodology.tavilyCreditsUsed <= 10, `credits ${plain.methodology.tavilyCreditsUsed}`); // 10 at full depth since format 12
    assert.ok(plain.methodology.geminiRequests <= GEMINI_REQUESTS_PER_AUDIT);
  });
});

// =====================================================================================================
// 3. E8: market disclosure, no format or accounting change
// =====================================================================================================

describe('E8: market disclosure', () => {
  test('the wording is exactly as approved', () => {
    assert.equal(MARKET_DISCLOSURE, "No market was specified for this audit. AI-generated responses may therefore reflect the models' default market assumptions.");
  });

  test('no change to the Gemini reservation or ceiling (M2 needed no format bump; M3 later moved to format 11)', () => {
    assert.equal(GEMINI_REQUESTS_PER_AUDIT, 18);
    assert.equal(GEMINI_AUDIT_REQUEST_CEILING, 60);
    assert.ok(REPORT_FORMAT_VERSION >= 10);
  });

  // Replaces a weak in-memory check (V1.2 M3, D4): a REAL saved format 10 report, produced by the engine after M2 and
  // before M3 (tests/fixtures/report-format-10.json), still carries the M2 market line and is still readable.
  // That it opens exactly as saved is tested in tests/legacy-reports.test.ts, and that it renders in tests/ui/smoke.tsx.
  test('a real saved format 10 report carries the market disclosure and stays readable after format 11', () => {
    const saved = JSON.parse(readFileSync(new URL('./fixtures/report-format-10.json', import.meta.url), 'utf8')) as Report;
    assert.equal(saved.version, 10);
    assert.ok(saved.methodology.limitations.includes(MARKET_DISCLOSURE), 'the M2 line was saved with the report');
    assert.ok(READABLE_REPORT_VERSIONS.includes(saved.version), 'format 10 is still opened after the move to format 11');
    assert.notEqual(saved.version, REPORT_FORMAT_VERSION, 'it is an older format, not the current one');
    assert.equal('auditNotice' in saved, false, 'nothing from format 11 is filled in');
  });
});

// =====================================================================================================
// 4. E3: YouTube video labels
// =====================================================================================================

describe('E3: YouTube video labels', () => {
  test('title first, then channel', () => {
    assert.equal(youtubeVideoLabel("Why You Shouldn't Pay $260 for It", 'Skincare Evidence'), 'YouTube video: "Why You Shouldn\'t Pay $260 for It" (Skincare Evidence)');
  });

  test('a long title is clipped; a missing title or channel is left out, not invented', () => {
    const long = youtubeVideoLabel('word '.repeat(40).trim(), 'Channel');
    assert.ok(long.startsWith('YouTube video: "word word'));
    assert.ok(long.endsWith('…" (Channel)'));
    assert.equal(youtubeVideoLabel('A title', undefined), 'YouTube video: "A title"');
    assert.equal(youtubeVideoLabel('A title', '  '), 'YouTube video: "A title"');
    assert.equal(youtubeVideoLabel('', 'Channel'), 'YouTube video (Channel)');
  });

  test('"between the lines" evidence uses the video label; comments and other sources keep their labels', () => {
    const items = EXAMPLE_REPORT.evidence;
    const video = items.find((i) => i.kind === 'youtube_video');
    const comment = items.find((i) => i.kind === 'youtube_comment');
    const review = items.find((i) => i.kind === 'review');
    assert.ok(video && comment && review);
    const index = buildEvidenceIndex({} as never, { items: items.filter((i) => i.kind !== 'site_page') } as never);
    assert.equal(index.toInsight(video.id)?.label, youtubeVideoLabel(video.title, video.channel));
    assert.equal(index.toInsight(comment.id)?.label.startsWith('Viewer comment on a YouTube video: '), true);
    assert.equal(index.toInsight(review.id)?.label.startsWith(`Article or review on ${review.domain}: `), true);
  });
});

// =====================================================================================================
// 5. E9: quota-reset wording
// =====================================================================================================

describe('E9: quota-reset wording', () => {
  test('the default (Pacific) day is named; "tomorrow" is gone', () => {
    delete process.env.QUOTA_TIMEZONE;
    assert.equal(USER_MESSAGES.dailyLimit, "Today's free scans are used up. New audits reopen after midnight Pacific time.");
    assert.equal(USER_MESSAGES.visitorLimit, 'You have used your free audit for today. You can start another after midnight Pacific time. Saved reports and the example report are still available.');
    for (const message of [USER_MESSAGES.dailyLimit, USER_MESSAGES.visitorLimit]) assert.equal(/tomorrow/i.test(message), false);
  });

  test('the wording follows QUOTA_TIMEZONE, the setting the counters use (an invalid zone is counted in UTC)', () => {
    assert.equal(quotaResetPhrase('America/Los_Angeles'), 'after midnight Pacific time');
    assert.equal(quotaResetPhrase('Europe/London'), 'after midnight (Europe/London time)');
    assert.equal(quotaResetPhrase('UTC'), 'after midnight UTC');
    assert.equal(quotaResetPhrase('Not/AZone'), 'after midnight UTC');
    process.env.QUOTA_TIMEZONE = 'Europe/London';
    try {
      assert.ok(USER_MESSAGES.dailyLimit.endsWith('after midnight (Europe/London time).'));
    } finally {
      delete process.env.QUOTA_TIMEZONE;
    }
  });

  test('the other limit messages are unchanged', () => {
    assert.equal(USER_MESSAGES.geminiDaily, "Gemini's free daily quota is used up. New audits reopen after it resets (midnight Pacific time).");
    assert.equal(USER_MESSAGES.monthlyLimit, "This month's free research budget is used up. New audits reopen on the 1st. Saved reports and the example report still work.");
  });
});

// =====================================================================================================
// 6. E6: non-Latin brand names
// =====================================================================================================

describe('E6: non-Latin brand names', () => {
  test('a name with no Latin letters or digits gets the new message', () => {
    for (const brand of ['설화수', '资生堂', 'Ла Рош', 'سولواسو']) {
      assert.deepEqual(validateAuditInput({ brand, category: 'skincare' }), { ok: false, message: NON_LATIN_BRAND_MESSAGE }, brand);
    }
    assert.match(NON_LATIN_BRAND_MESSAGE, /Latin letters/);
    assert.match(NON_LATIN_BRAND_MESSAGE, /Sulwhasoo rather than 설화수/);
  });

  test('the rule itself is unchanged: Latin, accented and mixed names pass; other messages are as before', () => {
    for (const brand of ['Sulwhasoo', 'La Roche-Posay', 'Clarins', 'Sulwhasoo 설화수', 'L’Oréal']) {
      assert.equal(validateAuditInput({ brand, category: 'skincare' }).ok, true, brand);
    }
    assert.deepEqual(validateAuditInput({ brand: '##', category: 'skincare' }), { ok: false, message: "Brand names can use letters, numbers, spaces and . & ' + - ! only." });
    assert.deepEqual(validateAuditInput({ brand: 'a', category: 'skincare' }), { ok: false, message: 'Enter a brand name (at least 2 characters).' });
  });
});

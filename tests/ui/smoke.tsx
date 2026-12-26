// UI smoke test: render every page to HTML on the server side with stand-ins for Next.js and
// Recharts. This catches runtime errors in the components. It is NOT a real Next.js build.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import HomePage from '@/app/page';
import PrivacyPage from '@/app/privacy/page';
import NotFound from '@/app/not-found';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { EvidenceRefs } from '@/components/report/parts';
import { ReportView } from '@/components/report/ReportView';
import { AuditCounterView, type LimitsResponse } from '@/components/site/AuditCounter';
import { LimitNotice, RecentChoice } from '@/components/AuditForm';
import { ReportDocument } from '@/components/report/ReportDocument';
import { EXAMPLE_REPORT } from '@/lib/report/example-report';
import type { Report, SetAsideEvidence } from '@/lib/types';

const out = process.argv[2] ?? '/tmp/si-ui';
mkdirSync(out, { recursive: true });

function page(name: string, body: ReactElement): string {
  const html = renderToStaticMarkup(
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="stylesheet" href="app.css" />
        {/* In the real site next/font sets these variables. Here the fonts fall back to system ones. */}
        <style>{':root{--font-inter-tight:"Inter Tight"}'}</style>
      </head>
      <body className="min-h-screen antialiased">
        <SiteHeader />
        <main>{body}</main>
        <SiteFooter />
      </body>
    </html>,
  );
  writeFileSync(`${out}/${name}.html`, `<!DOCTYPE html>${html}`);
  return html;
}

// A report where nothing could be assessed: every "insufficient data" branch must render.
const empty: Report = {
  ...EXAMPLE_REPORT,
  illustrative: false,
  overallConfidence: { status: 'not_stated', reason: 'Not stated, because audience perception and content gap severity could not be assessed in this audit.' },
  visibility: { metric: { status: 'insufficient', reason: 'Only 3 of 8 questions could be counted.' }, detail: { ...EXAMPLE_REPORT.visibility.detail, counted: 3 } },
  brandProfile: null,
  signatureAnswer: null,
  perception: { ...EXAMPLE_REPORT.perception, metric: { status: 'insufficient', reason: 'No independent discussions were found.' }, praise: [], complaints: [], advocacy: [], concerns: [], creatorVsCustomer: '', detail: { ...EXAMPLE_REPORT.perception.detail, sponsoredItems: [] } },
  contentGap: { metric: { status: 'insufficient', reason: "The brand's official website could not be identified with confidence." }, detail: { ...EXAMPLE_REPORT.contentGap.detail, domain: null, checklist: [], excluded: [], productLines: [], positioning: [], signatureClaim: null } },
  claims: [],
  competitors: { rows: [EXAMPLE_REPORT.competitors.rows[0]], note: 'Gemini did not recommend other brands often enough to name competitors.' },
  disconnect: { status: 'cannot_assess', reason: 'The two scores cannot be compared.', disagreements: [] },
  betweenTheLines: EXAMPLE_REPORT.betweenTheLines.map((c) => ({ id: c.id, title: c.title, status: 'cannot_assess' as const, basis: c.basis, evidence: [], reason: 'Not enough evidence in this audit.' })),
  fixes: [],
  fixesNote: 'Recommendations could not be generated for this audit.',
  evidence: [],
  warnings: ['YouTube was not available.'],
  methodology: { ...EXAMPLE_REPORT.methodology, unavailable: ['YouTube was not available.'], searches: [] },
};

// A report saved before version 4 (format 3): none of the fields added in 4. It must still open.
const { priceSupport: _priceSupport, productRange: _productRange, ...legacyDetail } = EXAMPLE_REPORT.contentGap.detail;
const legacy: Report = {
  ...EXAMPLE_REPORT,
  version: 3,
  illustrative: false,
  contentGap: {
    ...EXAMPLE_REPORT.contentGap,
    detail: { ...legacyDetail, checklist: EXAMPLE_REPORT.contentGap.detail.checklist.map(({ relevance: _r, evidenceAbout: _e, relevanceNote: _n, ...item }) => item) },
  },
};

// REAL saved reports of the earlier formats (see tests/legacy-reports.test.ts): each must render, with the
// earlier-version notice, and without anything the old report never held.
function fixtureChecks(): [string, string, string[]][] {
  const out: [string, string, string[]][] = [];
  for (const version of [2, 3, 4, 5, 6]) {
    const report = JSON.parse(readFileSync(new URL(`../fixtures/report-format-${version}.json`, import.meta.url), 'utf8')) as Report;
    const html = page(`format${version}`, <ReportView report={report} />);
    // Formats 2 to 5 carry both earlier-version notices; format 6 only the one about brand identity checks.
    const needles = ['saved before audits checked whether the brand is recognised', 'Single-audit estimate', report.brand];
    if (version < 6) needles.push('saved before the latest changes', 'nothing missing from it has been filled in');
    if (version >= 4) needles.push('Products identified in the pages read');
    if (version < 4) needles.push("Product lines found on the brand");
    out.push([`format${version}`, html, needles]);
    if (version === 6 && (html.includes('saved before the latest changes') || html.includes('Found but not counted') && html.includes('Who the brand was established to be'))) {
      console.error('FABRICATED in format6: an old notice or an identity section it never had');
      process.exitCode = 1;
    }
    for (const absent of version < 4 ? ['Price position, supported by', 'Products identified in the pages read', 'Product range: partially assessed'] : []) {
      if (html.includes(absent)) {
        console.error(`FABRICATED in format${version}: ${absent}`);
        process.exitCode = 1;
      }
    }
  }
  return out;
}

const withSetAside: Report = {
  ...EXAMPLE_REPORT,
  illustrative: false,
  contentGap: {
    ...EXAMPLE_REPORT.contentGap,
    detail: {
      ...EXAMPLE_REPORT.contentGap.detail,
      priceSupport: {
        status: 'not_independent',
        tier: 'premium',
        sources: [],
        setAside: [{ domain: 'galderma.com', url: 'https://www.galderma.com/news/x', quote: 'Cetaphil Unveils Premium Product Line', tier: 'premium', reason: 'a press release or company announcement' }],
      },
    },
  },
};

// Report format 9: "Found but not counted" entries with and without the matched-context field. A format 7 or 8
// report (and any entry without the field, or with a malformed one) must render exactly as before.
const asideBase = [
  { title: 'Plain entry without context', url: 'https://reviews.example.org/plain', domain: 'reviews.example.org', reason: 'Read and judged to be about a different business that has a similar name.' },
  { title: 'Entry with context', url: 'https://reviews.example.org/with', domain: 'reviews.example.org', reason: 'Names both "COS" and "COS IQ" (a different name), so what it says cannot be attributed to COS.' },
];
const goodText = 'We also tried a COS IQ serum from a different company';
const goodContext = { text: goodText, markFrom: goodText.indexOf('COS IQ'), markTo: goodText.indexOf('COS IQ') + 6, field: 'snippet' as const, rule: 'follower' as const };
const identityWith = (setAside: SetAsideEvidence[]) => ({
  status: 'recognised' as const,
  geminiRecognised: true,
  verifiedDomain: null,
  summary: 'Gemini recognised the brand in this category.',
  setAside,
  setAsideCount: setAside.length,
});
const withContext: Report = { ...EXAMPLE_REPORT, illustrative: false, version: 9, identity: identityWith([asideBase[0], { ...asideBase[1], matchedContext: goodContext }]) };
const withoutContext: Report = { ...EXAMPLE_REPORT, illustrative: false, version: 8, identity: identityWith(asideBase) };
const malformed: Report = {
  ...withoutContext,
  version: 9,
  identity: identityWith([asideBase[0], { ...asideBase[1], matchedContext: { text: 'abc', markFrom: 50, markTo: 99, field: 'snippet', rule: 'follower' } }, { ...asideBase[1], url: 'https://reviews.example.org/odd', matchedContext: 'not an object' as never }]),
};
const hostileText = 'a <b>bold</b> <script>alert(1)</script> COS IQ end';
const hostile: Report = { ...withContext, identity: identityWith([{ ...asideBase[1], matchedContext: { text: hostileText, markFrom: hostileText.indexOf('COS IQ'), markTo: hostileText.indexOf('COS IQ') + 6, field: 'comment' as const, rule: 'follower' as const } }]) };

// The three new rules as a reader sees them: each note must be displayed next to its item.
const withNewRules: Report = {
  ...EXAMPLE_REPORT,
  illustrative: false,
  contentGap: {
    ...EXAMPLE_REPORT.contentGap,
    detail: {
      ...EXAMPLE_REPORT.contentGap.detail,
      checklist: [
        ...EXAMPLE_REPORT.contentGap.detail.checklist,
        { id: 'c8', source: 'customer_concern', text: 'Which cleanser is best for combination or oily skin types?', level: 'partial', url: 'https://brand.example/faq', quote: 'suitable for a wide range of skin types', relevance: 'indirect', relevanceNote: 'The words quoted say the product suits a range of types. They do not say it is the best choice for the need asked about, so this counts as touched on, not as a clear answer.' },
        { id: 'c9', source: 'customer_concern', text: 'Are certain products available outside the United States or in Europe?', level: 'none', url: 'https://brand.example/new', quote: 'we have detected that you are shopping from a different location', relevance: 'indirect', relevanceNote: "The words quoted do not say where products are available. A notice about the visitor's location is not availability information. It counts as not addressed unless a page states actual regional availability." },
        { id: 'q9', source: 'category_question', text: 'Which skincare brands do dermatologists recommend most?', level: 'partial', url: 'https://brand.example/about', quote: 'The #1 dermatologist-recommended brand', relevance: 'indirect', expertEvidence: 'brand_claim', relevanceNote: "The brand's own page says experts recommend or endorse it, but the words quoted name no expert or organisation, and this audit did not verify the claim. It is shown as the brand's claim and counts as touched on, not as a clear answer.", geminiNamedBrand: false },
        { id: 'q10', source: 'category_question', text: 'Which skincare brands do dermatologists recommend most?', level: 'partial', url: 'https://brand.example/about2', quote: 'Recommended by Dr. Jane Smith, dermatologist', relevance: 'brand_wide', expertEvidence: 'recommendation', brandClaim: true, relevanceNote: "A named expert or organisation is quoted, on the brand's own page. This is the brand's own statement on its website. It shows what the brand claims; it does not independently establish that experts recommend it. It counts as touched on, not as a clear answer." },
        { id: 'q11', source: 'category_question', text: 'What skincare brands are best for sensitive skin?', level: 'partial', url: 'https://brand.example/sensitive', quote: 'Our brand is a dermatologist recommended sensitive skincare brand.', relevance: 'brand_wide', brandClaim: true, relevanceNote: "This is the brand's own statement on its website. It shows what the brand claims; it does not independently establish that it is the best or a suitable choice. It counts as touched on, not as a clear answer." },
      ],
    },
  },
  fixes: [{ ...EXAMPLE_REPORT.fixes[0], evidenceBase: '1 customer or reviewer source (2 excerpts in total)' }],
};

// V1.2 M3 (format 11). D3: the audit notice in each of its forms; D1: an exclusion quoting the brand's statement and
// a counted question whose "out of range" verdict was not used.
const current: Report = { ...EXAMPLE_REPORT, illustrative: false, version: 11 };
const noticeIncomplete: Report = {
  ...current,
  methodology: { ...current.methodology, unavailable: ['Gemini limit reached.', 'YouTube was skipped because no YouTube API key is configured.'] },
  auditNotice: {
    depth: 'reduced',
    items: [
      { code: 'gemini_ceiling', group: 'incomplete', text: 'The audit reached its limit of Gemini requests, so some steps did not run.' },
      { code: 'youtube_skipped_no_key', group: 'optional_skipped', text: 'YouTube was skipped because no YouTube API key is configured.' },
      { code: 'questions_fallback', group: 'informational', text: 'Gemini could not write questions for this category, so a standard set of questions was used.' },
    ],
  },
};
const noticeDepthOnly: Report = { ...current, methodology: { ...current.methodology, unavailable: [] }, auditNotice: { depth: 'minimal', items: [] } };
const noticeNone: Report = { ...current, methodology: { ...current.methodology, unavailable: [] } };
const explicitExclusion: Report = {
  ...current,
  visibility: {
    ...current.visibility,
    detail: {
      ...current.visibility.detail,
      rangeVerdictsNotUsed: 1,
      rows: current.visibility.detail.rows.map((row, i) => (i === 1 && row.state === 'counted' ? { ...row, rangeVerdictNotUsed: true as const } : row)),
    },
  },
};
// A report with long texts and many items: every one of the 12 pages must still fit its sheet (checked in a browser by
// tests/ui/pages-fit.py when that is run; here the render itself must not throw).
const long = (t: string) => `${t} ${'with a much longer explanation that keeps going to test how the page copes with real model output '.repeat(3)}`;
const stress: Report = {
  ...current,
  contentGap: { ...current.contentGap, detail: { ...current.contentGap.detail, checklist: [...current.contentGap.detail.checklist, ...current.contentGap.detail.checklist.map((c) => ({ ...c, id: `${c.id}x`, text: long(c.text) }))] } },
  fixes: [...current.fixes, ...current.fixes].map((f, i) => ({ ...f, action: long(f.action), why: long(f.why), expectedImpact: long(f.expectedImpact), priority: (i % 5) + 1 })),
  disconnect: { ...current.disconnect, disagreements: [...current.disconnect.disagreements, ...current.disconnect.disagreements].map((d) => ({ ...d, title: long(d.title).slice(0, 140), implication: long(d.implication) })) },
  perception: { ...current.perception, concerns: [...current.perception.concerns, ...current.perception.concerns.map((c) => ({ ...c, id: `${c.id}x`, label: long(c.label) }))] },
};

const checks: [string, string, string[]][] = [
  ['home', page('home', <HomePage />), ['Review audit', 'Brand name', 'Choose a category', 'Example report', 'Built by Adyasha Chakra', '</b>Mixed</span>']],
  ['privacy', page('privacy', <PrivacyPage />), ['human reviewers', 'Hobby plan', 'YouTube Terms of Service', 'Google Privacy Policy', 'My audits', 'local storage', 'not in a cookie']],
  ['example', page('example', <ReportView report={EXAMPLE_REPORT} />), ['Illustrative example', '<span>Medium confidence</span>', 'Gemini API recommendation visibility', 'Between the lines', 'Prioritised fix list', 'Sources and methodology', 'Insufficient data', 'Single-audit estimate', 'Based on', 'Products identified in the pages read', 'not a verified inventory', 'about the mineral sunscreen', 'does not on its own show that the brand has changed', 'Market assumed: US English. Gemini is asked without a location, so it answers for its default market.']],
  ['legacy', page('legacy', <ReportView report={legacy} />), ['Product lines found on the brand', 'Single-audit estimate', 'Touched on', 'Not found in the pages read', 'saved before the latest changes', 'saved before audits checked whether the brand is recognised']],
  ...fixtureChecks(),
  ['newrules', page('newrules', <ReportView report={withNewRules} />), ['suits a range of types', 'is not availability information', 'counts as touched on, not as a clear answer', 'It is shown as the brand', 'A named expert or organisation is quoted', 'Touched on \u2014 brand claim', 'does not independently establish that it is the best or a suitable choice', 'The pages read here are the brand', '3 independent sources (customers or reviewers), 1 page of the brand']],
  ['setaside', page('setaside', <ReportView report={withSetAside} />), ['Price position: not established.', 'Found but not counted as independent evidence', 'a press release or company announcement', 'galderma.com']],
  ['context', page('context', <ReportView report={withContext} />), ['Found but not counted', 'Text that triggered this', '>COS IQ</mark>', 'a short capitalised word after the name', 'We also tried a ', 'Plain entry without context']],
  ['hostile-context', page('hostile-context', <ReportView report={hostile} />), ['Text that triggered this', '&lt;b&gt;bold&lt;/b&gt;', '&lt;script&gt;', '>COS IQ</mark>']],
  ['empty', page('empty', <ReportView report={empty} />), ['Insufficient data', 'Could not be assessed', 'Overall confidence: Not stated']],
  ['notfound', page('notfound', <NotFound />), ['not found']],
  // V1.2 M2 (E3): evidence links name a video by its title and channel; a comment keeps its own label.
  ['evidence-labels', page('evidence-labels', <EvidenceRefs ids={['V1', 'C1', 'R1']} report={EXAMPLE_REPORT} />), ['YouTube video: &quot;Northmere Skin: honest review after 30 days&quot; (Illustrative Creator)', 'YouTube comment', 'skinjournal.example']],
  // V1.2 M3
  ['notice-incomplete', page('notice-incomplete', <ReportView report={noticeIncomplete} />), ['data-testid="audit-notice"', 'This audit is incomplete', 'Research steps that failed or returned nothing usable:', 'The audit reached its limit of Gemini requests', 'Reduced research depth (reduced)', 'This is a planned limit, not a failure', 'Competitor sentiment was skipped.', 'Optional sources skipped (not a failure):', 'For information:', 'a standard set of questions was used', 'href="#missing"', 'id="missing"', 'See what was missing from this audit']],
  ['notice-depth', page('notice-depth', <ReportView report={noticeDepthOnly} />), ['About this audit&#x27;s coverage', 'Reduced research depth (minimal)', 'Only one search of the brand&#x27;s own site was made']],
  ['notice-none', page('notice-none', <ReportView report={noticeNone} />), ['Single-audit estimate']],
  ['explicit-exclusion', page('explicit-exclusion', <ReportView report={explicitExclusion} />), ['northmere-skin.example states: &quot;We do not make anti-aging treatments.&quot;', 'explicitly states that the brand does not offer that kind of product', 'Gemini judged this question outside the brand&#x27;s range, but the brand&#x27;s site does not state this', 'For 1 more, Gemini judged the question outside the brand&#x27;s range']],
  ['variance', page('variance', <ReportView report={current} />), ['so the evidence behind a score can differ from one run to the next', 'A difference between two audits, even a large one, does not on its own show that the brand has changed.', 'Everything below is what this particular audit actually did.', 'Not found in the pages read', 'were not found in the']],
  ['report-pages', page('report-pages', <ReportDocument report={EXAMPLE_REPORT} backHref="/example" auto={false} />), ['Executive summary', 'Where the brand stands today', 'The buying situations, and who owns them', 'Evidence appendix', '/ 12', 'Designed and directed by Adyasha Chakra']],
  ['report-pages-empty', page('report-pages-empty', <ReportDocument report={empty} backHref="/" auto={false} />), ['Evidence appendix', 'Executive summary']],
  ['report-pages-stress', page('report-pages-stress', <ReportDocument report={stress} backHref="/" auto={false} />), ['Evidence appendix', 'Recommendations in full']],
  // Getting a report back without an account: a copy link on the report and the full link in the PDF footer.
  ['copy-link', page('copy-link', <ReportView report={current} pdfHref="/report/abc/pdf?print=1" linkPath="/report/abc" />), ['Copy link', 'Save this link to reopen your report until ']],
  ['pdf-link', page('pdf-link', <ReportDocument report={current} backHref="/report/abc" auto={false} reportUrl="https://shelf.example/report/abc" />), ['Report kept until ', ' at https://shelf.example/report/abc', 'at https://shelf.example/report/abc.</p>']],
];
// The daily audit counter above the audit form, in each state, from /api/limits answers.
{
  const base: LimitsResponse = { available: true, siteLimit: 2, siteLeft: 1, visitorLimit: 1, visitorUsed: 0, blocked: null, resetAt: '2026-12-17T08:00:00.000Z', resetPhrase: 'after midnight Pacific time', message: null };
  const at = new Date('2026-12-17T03:21:00.000Z');
  const html = (l: LimitsResponse) => renderToStaticMarkup(<AuditCounterView limits={l} now={at} />);
  const expect: [string, string, string[]][] = [
    ['counter-open', html(base), ['Open today', '>1 of 2 audits left today<', 'You have not used your free audit yet.', 'resets after midnight Pacific time (', 'your time, in 4 h 39 min)']],
    ['counter-used', html({ ...base, visitorUsed: 1, blocked: 'visitor' }), ['Used today', 'You have used your audit for today', 'Each visitor gets one free audit a day.', 'href="/history"']],
    ['counter-none', html({ ...base, siteLeft: 0, blocked: 'daily' }), ['None left today', 'free audits are all used', 'Sorry about the wait.', 'only 2 audits can run each day', 'Read the sample report', 'Open My audits']],
    ['counter-gemini', html({ ...base, blocked: 'gemini', message: 'Gemini quota message' }), ['None left today', 'Gemini quota message', 'Read the sample report']],
  ];
  for (const [name, out, needles] of expect) for (const n of needles) if (!out.includes(n)) { console.error(`MISSING in ${name}: ${n}`); process.exitCode = 1; }
  if (html({ available: false }) !== '' || html({ ...base, resetAt: undefined }) !== '') {
    console.error('The counter must show nothing when the limits are not known');
    process.exitCode = 1;
  }
}
// PD-29: a brand audited in the last 7 days offers a choice; a refused start says when, kindly, and where to read now.
{
  const noop = () => undefined;
  const at = new Date('2026-12-17T03:21:00.000Z');
  const recent = { id: 'abcdefghij0123456789', createdAt: '2026-12-15T21:31:00.000Z' };
  const choice = renderToStaticMarkup(<RecentChoice recent={recent} brand="Aesop" category="Skincare &amp; Beauty" busy={false} onFresh={noop} onOpen={noop} onChange={noop} timeZone="America/New_York" />);
  const daily = renderToStaticMarkup(<LimitNotice code="daily_limit" message="x" resetAt="2026-12-17T08:00:00.000Z" recent={null} now={at} />);
  const visitor = renderToStaticMarkup(<LimitNotice code="visitor_limit" message="x" resetAt="2026-12-17T08:00:00.000Z" recent={recent} now={at} timeZone="America/New_York" />);
  const monthly = renderToStaticMarkup(<LimitNotice code="monthly_limit" message="This month's budget is used up." resetAt="2027-01-01T08:00:00.000Z" recent={null} now={at} timeZone="America/Los_Angeles" />);
  const expect: [string, string, string[]][] = [
    ['recent-choice', choice, ['was audited on 15 Dec 2026', 'See the report from 15 Dec 2026', 'href="/report/abcdefghij0123456789"', 'Run a fresh audit', 'counts as one of your free daily', 'Change brand or category']],
    ['limit-daily', daily, ["Sorry, today&#x27;s free audits are all used.", 'your time, in 4 h 39 min.', 'Read the sample report', 'href="/example"']],
    ['limit-visitor', visitor, ['You have used your free audit for today.', 'See the report from 15 Dec 2026', 'the recent report for this brand', 'Read the sample report']],
    ['limit-monthly', monthly, ["This month&#x27;s budget is used up.", 'New audits open again on 1 Jan 2027', 'Read the sample report']],
  ];
  for (const [name, out, needles] of expect) for (const n of needles) if (!out.includes(n)) { console.error(`MISSING in ${name}: ${n}`); process.exitCode = 1; }
  if (daily.includes('recent report')) { console.error('No recent report link without a recent report'); process.exitCode = 1; }
}
// The illustrative example never offers a link to a report that does not exist.
{
  const exampleView = renderToStaticMarkup(<ReportView report={EXAMPLE_REPORT} linkPath="/report/abc" />);
  const examplePdf = renderToStaticMarkup(<ReportDocument report={EXAMPLE_REPORT} backHref="/example" auto={false} reportUrl="https://shelf.example/report/abc" />);
  if (exampleView.includes('Copy link') || examplePdf.includes('shelf.example')) {
    console.error('The illustrative example must not show a report link');
    process.exitCode = 1;
  }
}

// Optional: a report produced by the engine in tests/pipeline.test.ts (run with SI_DUMP_REPORT set),
// so the pages are also rendered from real engine output and not only from the hand-written example.
const dumpPath = process.env.SI_PIPELINE_REPORT;
const identityDump = process.env.SI_IDENTITY_REPORT;
if (identityDump && existsSync(identityDump)) {
  // A report from the engine for a brand Gemini did not recognise (tests/identity.test.ts, SI_DUMP_IDENTITY_REPORT).
  const notRecognised = JSON.parse(readFileSync(identityDump, 'utf8')) as Report;
  const html = page('not-recognised', <ReportView report={notRecognised} />);
  checks.push(['not-recognised', html, ['Brand not recognised in this category.', 'Brands Gemini recommended', 'Not compared', 'Who the brand was established to be', 'Found but not counted']]);
  if (html.includes('saved before audits checked')) {
    console.error('A current report must not carry the earlier-version notice');
    process.exitCode = 1;
  }
}
// Optional: a report from the engine in which the real Lemon8 page was set aside as mixed-brand (tests/mixed-brand.test.ts, SI_DUMP_MIXED_REPORT).
const mixedDump = process.env.SI_MIXED_REPORT;
if (mixedDump && existsSync(mixedDump)) {
  const mixedReport = JSON.parse(readFileSync(mixedDump, 'utf8')) as Report;
  checks.push(['mixed-brand', page('mixed-brand', <ReportView report={mixedReport} />), ['Found but not counted', 'lemon8-app.com', 'Names both', 'COSRX', 'cannot be attributed to COS']]);
}
if (dumpPath && existsSync(dumpPath)) {
  const fromEngine = JSON.parse(readFileSync(dumpPath, 'utf8')) as Report;
  checks.push(['pipeline', page('pipeline', <ReportView report={fromEngine} />), ['Could not be assessed', 'Hypothesis to test, not a measured result', 'How the sample breaks down', 'Why this model', 'Uncertain', 'about sunscreen', 'Products identified in the pages read', 'supported by independent sources']]);
}

// Formats 7 and 8 (real engine output over the simulated services) open without either earlier-version notice
// and without anything the later format added.
for (const version of [7, 8, 9]) {
  const saved = JSON.parse(readFileSync(new URL(`../fixtures/report-format-${version}.json`, import.meta.url), 'utf8')) as Report;
  const html = page(`format${version}`, <ReportView report={saved} />);
  checks.push([`format${version}`, html, [saved.brand, 'Single-audit estimate', 'Sources and methodology']]);
  for (const absent of ['Text that triggered this', 'saved before audits checked whether the brand is recognised', 'saved before the latest changes']) {
    if (html.includes(absent)) {
      console.error(`FABRICATED in format${version}: ${absent}`);
      process.exitCode = 1;
    }
  }
}
// An entry without the field, or with a malformed one, renders byte-for-byte like an entry that never had it.
{
  const plainHtml = renderToStaticMarkup(<ReportView report={{ ...withoutContext, version: 9 }} />);
  const malformedHtml = renderToStaticMarkup(<ReportView report={malformed} />);
  const stripped = renderToStaticMarkup(<ReportView report={{ ...malformed, identity: identityWith([asideBase[0], asideBase[1], { ...asideBase[1], url: 'https://reviews.example.org/odd' }]) }} />);
  if (plainHtml.includes('Text that triggered this') || malformedHtml.includes('Text that triggered this')) {
    console.error('A missing or malformed matchedContext must show nothing extra');
    process.exitCode = 1;
  }
  if (malformedHtml !== stripped) {
    console.error('A malformed matchedContext must render exactly like an entry without it');
    process.exitCode = 1;
  }
}

// V1.2 M3: format 10 (real engine output from before M3) renders with the D2 wording, the earlier exclusion rule text
// and only the generic note for older formats; and what must NOT appear on the M3 pages.
{
  const saved = JSON.parse(readFileSync(new URL('../fixtures/report-format-10.json', import.meta.url), 'utf8')) as Report;
  const html = page('format10', <ReportView report={saved} />);
  checks.push(['format10', html, [saved.brand, 'Single-audit estimate', 'Not found in the pages read', 'Notes on this audit', 'This report lists information that was missing from the audit.', 'href="#missing"', 'the brand&#x27;s own pages show it does not sell that kind of product']]);
  for (const absent of ['This audit is incomplete', 'data-testid="audit-notice"', 'saved before audits checked whether the brand is recognised', 'saved before the latest changes', 'explicitly states that the brand does not offer']) {
    if (html.includes(absent)) {
      console.error(`FABRICATED in format10: ${absent}`);
      process.exitCode = 1;
    }
  }
}
const pageHtml = (name: string) => checks.find(([n]) => n === name)?.[1] ?? '';
const mustNotContain: [string, string[]][] = [
  ['notice-depth', ['This audit is incomplete', 'failed or returned nothing usable', 'href="#missing"']],
  ['notice-none', ['data-testid="audit-notice"', 'Notes on this audit', 'Reduced research depth']],
  ['example', ['data-testid="audit-notice"', 'Notes on this audit', 'The site lists no anti-aging products', 'a few points']],
  ['variance', ['a few points', 'Not addressed']],
  ['legacy', ['Not addressed']],
  // Pre-release fixes (16 Dec): the landing card labels mixed opinions as Mixed, never Neutral;
  // the confidence tag's words are read directly, with no aria-label on a plain span.
  ['home', ['</b>Neutral</span>', 'c-neu']],
  ['example', ['class="si-conf" aria-label', 'aria-label="High confidence"', 'aria-label="Medium confidence"', 'aria-label="Low confidence"']],
];
for (const [name, absents] of mustNotContain) {
  for (const absent of absents) {
    if (pageHtml(name).includes(absent)) {
      console.error(`UNEXPECTED in ${name}: ${absent}`);
      process.exitCode = 1;
    }
  }
}

let failed = false;
for (const [name, html, needles] of checks) {
  for (const needle of needles) {
    if (!html.includes(needle)) {
      failed = true;
      console.error(`MISSING in ${name}: ${needle}`);
    }
  }
  // The builder credit is in the root layout, so it must be on every page, spelled correctly.
  if (!html.includes('Built by Adyasha Chakra')) {
    failed = true;
    console.error(`MISSING in ${name}: Built by Adyasha Chakra`);
  }
  if (/Adya\s+Chakra/.test(html)) {
    failed = true;
    console.error(`OLD SPELLING in ${name}`);
  }
  console.log(`${name}: ${html.length} chars`);
}
if (checks[2][1].includes('saved before the latest changes')) {
  failed = true;
  console.error('A current report must not carry the earlier-version notice');
}
if (EXAMPLE_REPORT.illustrative && /href="https:\/\/[a-z.-]*example/.test(checks[2][1])) {
  failed = true;
  console.error('The illustrative example must not contain outbound source links');
}
// Checks above that report through process.exitCode count too, so no failure is lost on exit.
process.exit(failed || process.exitCode === 1 ? 1 : 0);

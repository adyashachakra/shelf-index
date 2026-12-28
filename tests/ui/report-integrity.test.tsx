// Report integrity checks (Aesop report fix brief, 16 Dec 2026, Part 1 C). They run on every saved report fixture,
// so the mistakes found in the Aesop report (ac678f7a) cannot come back in any report:
//  1. every "A of B" in the text is possible (A <= B), and the key sentences match the data behind them;
//  2. a heading that states a count matches the items shown;
//  3. source counts use the one independent-source rule, and no other source wording is used;
//  4. no text is cut short ("…" or "...") in the 12 pages, the appendix or the web report;
//  5. every headline finding has a linked fix, or the report says plainly that it has none yet;
//  6. "higher = worse" appears with every content gap score.
// Added after the mockup review (Adyasha Chakra, 16 Dec 2026):
//  7. every citation is of a kind that can support the claim it sits on (the brand's site for site claims, and so on);
//  8. the plan never ties the next audit to this report's expiry;
//  9. a fix shows the same independent-source count as the theme it answers;
// 10. fix order is counted out of the fixes shown, never out of a fixed scale;
// 11. the verdict is one plain line, the same on the cover and page 2, and never overstates.
// Added with Part 2 (Adyasha Chakra, 17 Dec 2026):
// 12. the verdict and headlines name Gemini, not "AI";
// 13. scores within 5 points are called similar, never ranked, and readings near a midline say so;
// 14. a rival sentiment score on fewer than 15 opinions is marked "small sample";
// 15. when brand-specific questions were asked, the visibility split and the comparability sentence are shown;
// 16. format 12 is strict: every headline finding has a fix or a specific reason from the audit;
// 17. the market is stated when the report holds it; page 3 names the checked statements and has no repeated row.
// Added with the V1.2 quality pass (25 Dec 2026), each for a class of mistake found reading the reports as a brand
// strategist, a CMO and a marketing professor, and run on simulated luxury, mass, fashion, food, tech and small brands:
// 18. a count of one takes the singular ("1 video", never "1 videos");
// 19. two scores are never subtracted or matched in points: they measure different things;
// 20. how often Gemini names the brand is said in one way everywhere (never "rarely" for 4 of 7);
// 21. the page 6 lead word agrees with the perception score, and there is no lead word without a score;
// 22. "little independent coverage" only on fewer than 8 independent sources;
// 23. no causal, guaranteed or jargon wording ("will increase", "drives sales", "supports", "Reddit silent");
// 24. the voices on page 6 add up to the opinions counted;
// 25. when neither journey step is weaker, page 7 names both measures;
// 26. "why Gemini may not name it" appears only when visibility is below 50.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { ReportDocument } from '@/components/report/ReportDocument';
import { ReportView } from '@/components/report/ReportView';
import { EXAMPLE_REPORT } from '@/lib/report/example-report';
import { forRender, isMeasuredFix, MEASURED_BASE, PERCEPTION_SMALL_SAMPLE } from '@/lib/report/render-ready';
import { CLAIM_ACCEPTS } from '@/components/report/ReportPages';
import { FEW_INDEPENDENT_SOURCES } from '@/lib/report/diagnosis';
import { SIMULATED_REPORTS } from './simulated-reports';
import {
  answersOf,
  Cites,
  audienceLead,
  entryRows,
  namedOnlyInBrandSpecific,
  SPECIFIC_ONLY_PHRASE,
  contrastLine,
  journeyHeadline,
  competitiveHeadline,
  discoverability,
  executiveHeadline,
  FREQUENCY_PHRASE,
  geminiFrequency,
  findingsWithoutFix,
  HEADLINE_FINDINGS,
  mapReading,
  NOT_COMPARABLE,
  opinionSplit,
  perceptualMap,
  rankedGaps,
  rivalReason,
  reasonText,
  SENTIMENT_MID,
  SIMILAR_WITHIN,
  SMALL_SAMPLE,
  splitSentence,
  statementPhrase,
  suggestedOrder,
  tallyFor,
  themeOfFix,
} from '@/lib/report/pages';
import { sameBuyerQuestion } from '@/lib/report/visuals';
import type { Report } from '@/lib/types';

const fixtureDir = new URL('../fixtures/', import.meta.url);

function load(name: string): Report {
  const raw = JSON.parse(readFileSync(new URL(name, fixtureDir), 'utf8'));
  return (raw.report ?? raw) as Report;
}

/** Format 12 with no fix at all: every finding needs its reason, AI visibility from the visibility diagnosis. */
const NO_FIXES: Report = { ...structuredClone(EXAMPLE_REPORT), fixes: [], fixesNote: 'Recommendations could not be generated for this audit.' };
/** Format 12 with close sentiment scores, one fix, no diagnosis and no note on the fixes. */
const CLOSE: Report = (() => {
  const r = structuredClone(EXAMPLE_REPORT);
  for (const row of r.competitors.rows) {
    if (row.name === 'Ovalis Labs' && row.sentiment.status === 'scored') row.sentiment.score = 70;
    if (row.name === 'Kindra & Co' && row.sentiment.status === 'scored') row.sentiment.score = 75;
  }
  r.fixes = r.fixes.slice(0, 1);
  delete r.fixesNote;
  delete r.visibilityDiagnosis;
  // Every sentiment score from the same kind of source (format 13), so liking may be compared at all.
  r.competitors.sentimentBasis = 'review_pages';
  return r;
})();

/**
 * The text with the report's verbatim quotations of its sources taken out: Gemini's own answers and the titles and
 * text of the evidence. They are shown as written ("Why This Is Worth Buying...", "guaranteed to be free of"), so a
 * wording rule about the report's own words does not apply to them (added with the Our Place report, 26 Dec 2026).
 */
function withoutQuotes(t: string, report: Report): string {
  const quoted = [
    ...[...report.answers, ...(report.signatureAnswer ? [report.signatureAnswer] : [])].flatMap((a) => [a.answer ?? '', ...(a.recommendations ?? []).map((r) => r.why ?? '')]),
    ...report.evidence.flatMap((e) => [e.title, e.text]),
  ]
    .flatMap((q) => [q, ...q.split(/(?<=[.!?])\s+/)])
    .map((q) => q.trim())
    .filter((q) => q.length >= 12)
    .sort((a, b) => b.length - a.length);
  // Inline markup (a brand name in bold, say) can change the spacing of a rendered quote, so spacing is not compared.
  let out = t;
  for (const q of quoted) {
    const re = new RegExp(q.split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s*'), 'g');
    out = out.replace(re, ' ');
  }
  return out;
}

const REPORTS: [string, Report][] = ([
  ['example', EXAMPLE_REPORT],
  ['format 12, no fixes', NO_FIXES],
  ['format 12, close scores', CLOSE],
  // Simulated brands of every kind (TEST DATA, see simulated-reports.ts).
  ...SIMULATED_REPORTS,
  ...[2, 3, 4, 5, 6, 7, 8, 9, 10].map((v) => [`format ${v}`, load(`report-format-${v}.json`)] as [string, Report]),
  // The report that prompted these checks. Real audit output; see aesop-ac678f7a.README.md.
  ...(existsSync(new URL('aesop-ac678f7a.json', fixtureDir)) ? [['aesop', load('aesop-ac678f7a.json')] as [string, Report]] : []),
  // The Our Place audit of 26 Dec 2026 (format 12). Real audit output; see ourplace-d05b41cd.README.md.
  ['our place', load('ourplace-d05b41cd.json')] as [string, Report],
  // Each report as it is shown: the readings worked out at render time (lib/report/render-ready.ts) included.
] as [string, Report][]).map(([n, r]) => [n, forRender(r)] as [string, Report]);

const decode = (s: string) =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&ldquo;|&rdquo;/g, '"')
    .replace(/&nbsp;/g, ' ');

/** The text of a fragment, with element boundaries kept as line breaks. */
const text = (html: string) => decode(html.replace(/<[^>]+>/g, '\n')).replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
/** The same text as running prose (inline markup joined). */
const prose = (html: string) => decode(html.replace(/<(?:b|span|a|i)(?: [^>]*)?>|<\/(?:b|span|a|i)>/g, '').replace(/<[^>]+>/g, '\n')).replace(/[ \t]+/g, ' ');

function pdfHtml(report: Report): string {
  return renderToStaticMarkup(<ReportDocument report={report} backHref="/" auto={false} reportUrl="https://shelf.example/report/x" />);
}

/** One page of the 12, by number. */
function pageHtml(html: string, n: number): string {
  const start = html.indexOf(`id="page-${n}"`);
  assert.ok(start >= 0, `page ${n} is rendered`);
  const next = html.indexOf('id="page-', start + 10);
  return html.slice(start, next < 0 ? undefined : next);
}

for (const [name, report] of REPORTS) {
  const html = pdfHtml(report);
  const web = renderToStaticMarkup(<ReportView report={report} />);

  test(`${name}: every "A of B" is possible`, () => {
    for (const [where, t] of [['report pages', prose(html)], ['web report', prose(web)]] as const) {
      for (const m of t.matchAll(/\b(\d+) of (?:the |all |these )?(\d+)\b/g)) {
        assert.ok(Number(m[1]) <= Number(m[2]), `${where}: "${m[0]}" states more than the whole`);
      }
    }
  });

  test(`${name}: the page 2 and page 8 numbers match the data`, () => {
    const d = discoverability(report);
    const p2 = prose(pageHtml(html, 2));
    if (d.rows.length > 0 && d.missing > 0) {
      assert.match(p2, new RegExp(`leave ${d.missing} of ${d.rows.length} buyer questions unanswered`));
      const rivalFirst = rankedGaps(report).filter((g) => g.state === 'missing' && g.rival).length;
      assert.ok(rivalFirst <= d.missing);
      if (rivalFirst > 0 && rivalFirst < d.missing) assert.match(p2, new RegExp(`on ${rivalFirst} of them, Gemini names a rival first`));
      if (rivalFirst > 0 && rivalFirst === d.missing) assert.match(p2, /Gemini names a rival first/);
      assert.match(prose(pageHtml(html, 8)), new RegExp(`${d.missing} of ${d.rows.length} buyer questions not found on the ${report.contentGap.detail.pagesRead} site pages read`));
    }
    const o = opinionSplit(report);
    if (report.perception.metric.status === 'scored') assert.match(p2, new RegExp(`${o.positive} of ${o.counted} counted opinions are positive`));
  });

  test(`${name}: headings that state a count match the items shown`, () => {
    const words = ['No', 'One', 'Two', 'Three', 'Four', 'Five'];
    const p2 = pageHtml(html, 2);
    const moves = p2.match(/<p class="k">(\w+) moves?<\/p>\s*<table[^>]*>([\s\S]*?)<\/table>/);
    const fixes = suggestedOrder(report);
    if (fixes.length === 0) assert.equal(moves, null);
    else {
      assert.ok(moves, 'the moves heading is shown');
      const rows = (moves[2].match(/<tr/g) ?? []).length;
      assert.equal(words.indexOf(moves[1]), rows, `"${moves[1]} moves" over ${rows} items`);
      assert.equal(rows, Math.min(3, fixes.length));
    }
    const h11 = text(pageHtml(html, 11).match(/<h2>([\s\S]*?)<\/h2>/)![1]);
    const n = h11.match(/^(\d+) fix/);
    if (n) {
      const shown = (pageHtml(html, 11).match(/<td style="width:27%"><b>/g) ?? []).length;
      const more = prose(pageHtml(html, 11)).match(/(\d+) more fix(?:es)? in the appendix/);
      assert.equal(Number(n[1]), shown + (more ? Number(more[1]) : 0), `"${h11}" matches the fixes shown plus those in the appendix`);
    }
  });

  test(`${name}: source counts use the one independent-source rule`, () => {
    for (const [where, t] of [['report pages', prose(html)], ['web report', prose(web)]] as const) {
      // "N independent sources" is the only allowed form; "N sources" without it is the old, conflicting wording.
      const bare = [...t.matchAll(/\b(\d+) (separate |unique |customer or reviewer )?sources?\b/g)].map((m) => m[0]);
      assert.deepEqual(bare, [], `${where}: source counts not under the independent-source rule: ${bare.join('; ')}`);
      for (const m of t.matchAll(/\b(\d+) excerpts? from (\d+) independent sources?/g)) {
        assert.ok(Number(m[1]) > Number(m[2]), `${where}: "${m[0]}" (excerpts are shown only when they outnumber sources)`);
      }
    }
  });

  test(`${name}: no text is cut short`, () => {
    for (const [where, t] of [['report pages', withoutQuotes(text(html), report)], ['web report', withoutQuotes(text(web), report)]] as const) {
      const cut = t.split('\n').filter((line) => /…|\.\.\./.test(line));
      assert.deepEqual(cut, [], `${where}: text cut short`);
    }
  });

  test(`${name}: every headline finding has a fix, or says it has none yet`, () => {
    // Her decision (16 Dec 2026): reports before format 12 may carry the explicit "No evidence-backed fix yet" line.
    // Format 12 (Part 2) is strict: a fix for every finding, or a specific reason from this audit for each one without.
    const p11 = prose(pageHtml(html, 11));
    const covered = new Set(report.fixes.flatMap((f) => answersOf(report, f)));
    const none = p11.match(/No evidence-backed fix yet for ([^.]+)\./)?.[1] ?? '';
    const strict = report.version >= 12;
    if (strict) assert.doesNotMatch(p11, /No evidence-backed fix yet/, 'format 12 gives a reason, not the older allowance');
    for (const finding of HEADLINE_FINDINGS) {
      const word = finding.startsWith('AI') ? finding : finding.toLowerCase();
      if (covered.has(finding)) assert.match(p11, new RegExp(`Answers: [^\\n]*${word}`), `${finding} is linked to a fix`);
      else if (!strict) assert.ok(none.includes(word), `${finding} has no fix and the page says so`);
      else {
        const line = p11.match(new RegExp(`No fix for ([^.:]*\\b${word}\\b[^.:]*)(?: met this audit's rules: a fix must rest on at least two independent sources from this audit\\.|\\. \\S)`));
        assert.ok(line, `${finding}: no fix, and no specific reason on page 11`);
        if (finding === 'AI visibility' && report.visibilityDiagnosis?.reasons.length) {
          for (const r of report.visibilityDiagnosis.reasons) { const t = reasonText(report, r); assert.ok(p11.includes(t.replace(/'/g, '&#x27;')) || p11.includes(t), `the diagnosis reason "${t}" is given`); }
        }
      }
    }
    if (strict) assert.deepEqual(findingsWithoutFix(report).filter((f) => !p11.includes(`No fix for`)), []);
  });

  test(`${name}: "higher = worse" appears with every content gap score`, () => {
    for (const [where, h] of [['report pages', html], ['web report', web]] as const) {
      const lines = text(h).split('\n').map((l) => l.trim());
      lines.forEach((line, i) => {
        // A content gap SCORE: the measure named right next to its number, either in one line ("content gap 81",
        // "Content gap severity 81") or as a number line beside a label line ("81" / "content gap, ...").
        const inline = /(?:content|site) gap(?: severity)?,? (?:\d{1,3}|n\/a)\b|gap severity (?:\d{1,3})\b/i.test(line);
        const label = /^content gap/i.test(line) && (/^(?:\d{1,3}|n\/a)$/.test(lines[i - 1] ?? '') || /^(?:\d{1,3}|n\/a)$/.test(lines[i + 1] ?? ''));
        if (!inline && !label) return;
        const near = lines.slice(Math.max(0, i - 2), i + 3).join(' ');
        assert.match(near, /higher (=|is) worse/, `${where}: "${line}" without "higher = worse"`);
      });
    }
  });

  test(`${name}: every citation fits the claim it sits on`, () => {
    const tagged = [...html.matchAll(/data-claim="([^"]+)" data-kinds="([^"]+)"/g)];
    for (const [, claim, kinds] of tagged) {
      const ok = CLAIM_ACCEPTS[claim as keyof typeof CLAIM_ACCEPTS];
      for (const k of kinds.split(',')) assert.ok(ok.includes(k as never), `a ${claim} claim cites a ${k} source`);
    }
    // The page 2 sentence about the brand's own pages cites those pages, when the audit read any.
    const p2 = pageHtml(html, 2);
    if (/The brand&#x27;s own pages|The brand's own pages/.test(p2) && report.evidence.some((e) => e.kind === 'site_page')) {
      assert.match(p2, /data-claim="site"/, 'page 2: the site sentence has no citation of the brand site');
    }
  });

  test(`${name}: the share-of-voice table adds up to its stated total, and shows the audited brand`, () => {
    const p4 = pageHtml(html, 4);
    const body = p4.slice(p4.indexOf('<tbody>'), p4.indexOf('</tbody>'));
    const rows = [...body.matchAll(/<tr[^>]*><td>([^<]+)<\/td><td>(\d+)<\/td>/g)];
    if (rows.length === 0) return;
    const sum = rows.reduce((n, m) => n + Number(m[2]), 0);
    const total = Number(text(p4).match(/(\d+) mentions across/)?.[1]);
    assert.equal(sum, total, `page 4 rows sum to ${sum}, the note says ${total}`);
    assert.ok(rows.some((m) => decode(m[1]) === report.brand), 'the audited brand has a row');
  });

  test(`${name}: the perception card states one source count, not an old one beside it`, () => {
    assert.doesNotMatch(text(web), /counted opinions?, drawn from \d+/);
  });

  test(`${name}: the plan never ties the next audit to this report's expiry`, () => {
    const p11 = text(pageHtml(html, 11));
    assert.doesNotMatch(p11, /before it expires|compare it with this report before/i);
  });

  test(`${name}: a fix shows the same source count as the theme it answers`, () => {
    for (const f of report.fixes) {
      const theme = themeOfFix(report, f);
      if (!theme) continue;
      const themeCount = tallyFor(report, theme.evidenceIds);
      assert.ok(prose(html).includes(`Rests on: ${themeCount}`) || prose(html).includes(`Rests on ${themeCount}`), `fix "${f.action.slice(0, 40)}" does not show ${themeCount}`);
    }
  });

  test(`${name}: fix order is counted out of the fixes shown`, () => {
    for (const [where, h] of [['report pages', html], ['web report', web]] as const) {
      assert.doesNotMatch(text(h), /Priority \d of 5|, P\d\b/, `${where}: priority out of a fixed scale`);
      for (const m of text(h).matchAll(/Order (\d+) of (\d+)/g)) assert.equal(Number(m[2]), report.fixes.length, `${where}: ${m[0]}`);
    }
  });

  test(`${name}: the verdict is plain, the same on the cover and page 2, and never overstates`, () => {
    const v = executiveHeadline(report);
    assert.match(
      v,
      /^(People like it\. Gemini (only names it in its niche|doesn't bring it up|rarely brings it up|sometimes brings it up|recommends it often)\.|Gemini recommends it often\. People have doubts\.|Few people talk about it, (and Gemini (doesn't either|rarely brings it up|sometimes brings it up|only names it in its niche)|but Gemini recommends it often)\.|People have doubts, and Gemini (doesn't bring it up|rarely brings it up|sometimes brings it up|only names it in its niche)\.|Not enough evidence yet to compare people and Gemini)$/,
    );
    // Until other AIs are added, the verdict and the headlines name Gemini (her decision, 17 Dec 2026).
    assert.doesNotMatch(v, /\bAI\b/);
    assert.doesNotMatch(competitiveHeadline(report), /\bAI\b/);
    for (const n of [1, 2, 4, 7, 9, 10]) assert.doesNotMatch(text(pageHtml(html, n).match(/<h2>([\s\S]*?)<\/h2>/)?.[1] ?? ''), /\bAI\b/, `page ${n} headline`);
    assert.doesNotMatch(prose(pageHtml(html, 1)), /\bAI\b/, 'cover');
    assert.doesNotMatch(v, /lov|rave|adore|everyone/i);
    const cover = prose(pageHtml(html, 1));
    const p2 = prose(pageHtml(html, 2));
    const esc = v.replace(/'/g, '&#x27;');
    assert.ok(cover.includes(v) || cover.includes(esc), 'cover verdict');
    assert.ok(p2.includes(v) || p2.includes(esc), 'page 2 headline');
  });
}

for (const [name, report] of REPORTS) {
  const html = pdfHtml(report);
  const web = renderToStaticMarkup(<ReportView report={report} />);
  const { points } = perceptualMap(report);
  const me = points.find((p) => p.audited);

  test(`${name}: close scores are called similar, never ranked`, () => {
    const head = competitiveHeadline(report);
    if (!me) return;
    const rivals = points.filter((p) => !p.audited);
    const near = rivals.filter((p) => Math.abs(p.sentiment - me.sentiment) <= SIMILAR_WITHIN);
    if (near.length > 0) assert.doesNotMatch(head, /^(Best|Least|First|Second|Third|Fourth|Fifth) (most )?liked/, `"${head}" ranks a score within ${SIMILAR_WITHIN} points`);
    if (rivals.length > 0 && near.length === rivals.length) assert.match(head, /^Liked about as much as rivals/);
    const p9 = prose(pageHtml(html, 9));
    for (const p of points) {
      const reading = mapReading(p.visibility, p.sentiment);
      assert.ok(p9.includes(reading), `page 9 reads ${p.name} as "${reading}"`);
      // Position words only: never "liked", which could contradict the cover verdict's own thresholds.
      assert.doesNotMatch(reading, /liked/i, `${p.name}: "${reading}"`);
      if (Math.abs(p.sentiment - SENTIMENT_MID) <= SIMILAR_WITHIN) assert.match(reading, /^Close to both|^Sentiment close to/, `${p.name}: sentiment ${p.sentiment} is near the midline`);
      else assert.doesNotMatch(reading, /^Sentiment close to|^Close to both/);
    }
  });

  test(`${name}: a rival sentiment score on a small sample is marked`, () => {
    const p9 = pageHtml(html, 9);
    for (const p of points.filter((x) => !x.audited && x.opinions < SMALL_SAMPLE)) {
      const row = p9.slice(p9.indexOf(`<td>${p.name.replace(/&/g, '&amp;')}`));
      assert.match(row.slice(0, row.indexOf('</tr>')), /small sample/, `page 9: ${p.name} (${p.opinions} opinions)`);
      const section = web.slice(web.indexOf('id="competitors"'));
      const webRow = section.slice(section.indexOf(`>${p.name.replace(/&/g, '&amp;')}</span>`));
      assert.match(webRow.slice(0, webRow.indexOf('</tr>')), /small sample/, `web: ${p.name}`);
    }
  });

  test(`${name}: the visibility split and the comparability sentence go together`, () => {
    const split = splitSentence(report);
    const p4 = prose(pageHtml(html, 4));
    const esc = (t: string) => t.replace(/'/g, '&#x27;');
    if (split) {
      for (const [where, t] of [['page 4', p4], ['web report', prose(web)]] as const) {
        assert.ok(t.includes(split), `${where}: "${split}"`);
        assert.ok(t.includes(NOT_COMPARABLE) || t.includes(esc(NOT_COMPARABLE)), `${where}: the comparability sentence`);
      }
    } else {
      assert.ok(!prose(html).includes(esc(NOT_COMPARABLE)) && !prose(web).includes(esc(NOT_COMPARABLE)), 'no comparability sentence without brand-specific questions');
      assert.doesNotMatch(text(html) + text(web), /Brand-specific question|Generic question/, 'no question kinds on a report without them');
    }
  });

  test(`${name}: the market is stated only when the report holds it`, () => {
    const market = report.questionPlan?.market;
    const p12 = prose(pageHtml(html, 12));
    if (market) {
      assert.ok(p12.includes(`Market assumed: ${market}`), 'page 12');
      const method = web.slice(web.indexOf('id="method"'));
      assert.ok(prose(method).includes(`Market assumed: ${market}`), 'web method section');
    } else assert.doesNotMatch(prose(html) + prose(web), /Market assumed/);
  });

  test(`${name}: page 3 names the checked statements and repeats no row`, () => {
    const p3 = prose(pageHtml(html, 3));
    assert.doesNotMatch(p3, /Category demand/);
    const lenses = [...pageHtml(html, 3).matchAll(/<tr[^>]*><td>([^<]+)<\/td>/g)].map((m) => m[1]);
    assert.equal(new Set(lenses).size, lenses.length, 'one row per lens');
    if (report.claims.length > 0) {
      const named = report.claims.filter((c) => c.verdict !== 'unverified').every((c) => p3.includes(statementPhrase(report, c).replace(/'/g, '&#x27;')) || p3.includes(statementPhrase(report, c)));
      assert.ok(named || /listed in the evidence appendix/.test(p3), 'page 3 names each checked statement or points to the appendix');
      // A statement is never shortened: each phrase is the whole statement less its subject.
      for (const c of report.claims) {
        const words = statementPhrase(report, c).split(/\s+/).length;
        // Less only the subject (the brand's name, however many words), a verb and "also".
        assert.ok(words >= c.text.trim().split(/\s+/).length - report.brand.split(/\s+/).length - 2, `"${c.text}" is shortened`);
      }
    }
  });

  // Display review (17 Dec 2026): the format 12 fields are shown where they exist.
  test(`${name}: format 12 fix fields, hypothesis labels and rival notes are shown`, () => {
    const all = prose(html) + prose(web);
    for (const f of report.fixes) {
      if (f.where) assert.ok(all.includes('Where:'), 'fix "where"');
      if (f.metric) assert.ok(all.includes('Track:') || all.includes(f.metric), 'fix metric');
      if (f.nextAuditCheck) assert.ok(all.includes('Next audit') || all.includes(f.nextAuditCheck), 'fix next-audit check');
    }
    const p10 = pageHtml(html, 10);
    for (const d of report.disconnect.disagreements ?? []) if (d) assert.match(p10, /a hypothesis to test/, 'page 10 disagreement is a hypothesis');
    if (report.visibilityDiagnosis) assert.match(prose(p10), /Why Gemini may not name it \(hypothesis\)/);
    const p9 = prose(pageHtml(html, 9));
    // Page 9 says direct or indirect; why each rival was compared is in the appendix (25 Dec 2026, to keep page 9 on
    // its sheet).
    const apx = prose(html.slice(html.indexOf('Evidence appendix')));
    for (const r of report.competitors.rows.filter((x) => x.reason && !x.isAuditedBrand)) {
      if (r.relation) assert.ok(p9.includes(r.relation === 'direct' ? 'Direct rival' : 'Indirect rival'), `page 9 says how ${r.name} is a rival`);
      const where = r.relation ? apx : p9;
      // The reason as shown: why it was chosen, with its counts worked out from the answers (Our Place fixes, 26 Dec 2026).
      const reason = rivalReason(r.reason, report, r.name);
      assert.ok((where.includes(r.name) || where.includes(r.name.replace(/&/g, '&amp;'))) && (where.includes(reason) || where.includes(reason.replace(/'/g, '&#x27;'))), `the report shows why ${r.name} was chosen`);
    }
    if (report.competitors.sisterBrands?.length) assert.match(p9, /Sister brands/);
    if (report.version >= 12 && report.fixes.length < 3 && report.fixesNote) assert.ok(all.includes(report.fixesNote) || all.includes(report.fixesNote.replace(/'/g, '&#x27;')), 'the honest fewer-fixes line is shown');
  });

  test(`${name}: score explanations are shown with each score`, () => {
    assert.equal((web.match(/data-testid="how-calculated"/g) ?? []).length, 3, 'three score cards, each with how it is calculated');
    const p12 = prose(pageHtml(html, 12));
    for (const w of ['1st 1.00', 'half of mixed', 'touched on 0.5']) assert.ok(p12.includes(w), `page 12: "${w}"`);
  });
}

for (const [name, report] of REPORTS) {
  test(`${name}: dates are in the visitor's own time zone; UTC only in the method section`, () => {
    // Dates go through LocalTime, which the browser switches to the visitor's zone (its server render is UTC and
    // is marked data-local-time). The method section is the one place that keeps the exact UTC time.
    const strip = (h: string) => h.replace(/<time[^>]*data-local-time[^>]*>[\s\S]*?<\/time>/g, '');
    const pages = strip(pdfHtml(report));
    const web = strip(renderToStaticMarkup(<ReportView report={report} />));
    const methodStart = web.indexOf('id="method"');
    const outsideMethod = methodStart < 0 ? web : web.slice(0, methodStart) + web.slice(web.indexOf('</section>', methodStart));
    for (const [where, h] of [['report pages', pages], ['web report', outsideMethod]] as const) {
      assert.doesNotMatch(text(h), /\bUTC\b/, `${where}: a date shown in UTC`);
      assert.doesNotMatch(text(h), /\b20\d\d-\d\d-\d\d\b/, `${where}: a raw date shown`);
    }
    assert.ok((pdfHtml(report).match(/data-local-time/g) ?? []).length >= 3, 'the cover, footers and plan use local times');
  });
}

test('report components never cut text with short() or clip()', () => {
  const dir = new URL('../../components/report/', import.meta.url);
  for (const file of readdirSync(dir)) {
    if (!file.endsWith('.tsx')) continue;
    const src = readFileSync(new URL(file, dir), 'utf8');
    assert.doesNotMatch(src, /\b(short|clip)\(/, `${file} cuts text`);
  }
});

// Page fit (17 Dec 2026): page 10 shows at most 3 diagnosis reasons; a 4th goes to the appendix.
test('a diagnosis with 4 reasons shows 3 on page 10 and the 4th in the appendix', () => {
  const r = structuredClone(EXAMPLE_REPORT);
  r.visibilityDiagnosis!.reasons.push({ id: 'few_reviews', text: 'This audit found 5 independent customer or reviewer sources and 1 customer discussion thread about Northmere Skin. With little independent coverage, Gemini may have less to go on when it decides which brands to name.', evidenceIds: ['D1', 'R1'] });
  r.visibilityDiagnosis!.reasons.push({ id: 'question_fit', text: 'Gemini named it in 1 of 2 generic questions and 3 of 5 brand-specific questions; a fourth possible reason.', evidenceIds: ['G1'] });
  const html = pdfHtml(r);
  const p10 = pageHtml(html, 10);
  assert.ok(!p10.includes('a fourth possible reason'), 'the 4th reason is not on page 10');
  assert.match(p10, /1 more possible reason is listed in the evidence appendix/);
  assert.ok(html.includes('a fourth possible reason'), 'the 4th reason is in the appendix');
});

// Adyasha Chakra, 18 Dec 2026: the verdict, the page 4 headline and the page 7 headline must never disagree.
for (const [name, report] of REPORTS) {
  test(`${name}: the verdict, page 4 and page 7 agree on how often Gemini names the brand`, () => {
    const f = geminiFrequency(report);
    const html = pdfHtml(report);
    const h = (n: number) => text(pageHtml(html, n).match(/<h2>([\s\S]*?)<\/h2>/)?.[1] ?? '');
    const verdict = executiveHeadline(report);
    if (f) assert.ok(verdict.includes(FREQUENCY_PHRASE[f]) || (f === 'never' && verdict.includes("doesn't either")) || (namedOnlyInBrandSpecific(report) && verdict.includes(SPECIFIC_ONLY_PHRASE)), `verdict "${verdict}" uses the ${f} wording`);
    if (f === 'never' || f === 'rarely') assert.doesNotMatch(h(4), /leads the recommendations/, `page 4 "${h(4)}" contradicts "${verdict}"`);
    const v = report.visibility.detail;
    const p7 = h(7);
    const named = p7.match(/names .+? in (\d+) of (\d+) answers/);
    if (named) assert.deepEqual([Number(named[1]), Number(named[2])], [v.appearances, v.counted], 'page 7 counts the same answers');
    for (const [word, fs] of [['rarely', ['sometimes', 'often']], ['often', ['never', 'rarely']], ["doesn't", ['rarely', 'sometimes', 'often']]] as const) {
      if (f && (fs as readonly string[]).includes(f)) for (const n of [2, 4, 7]) assert.ok(!new RegExp(`Gemini ${word}`).test(h(n)), `page ${n} says "${word}" but the verdict is ${f}`);
    }
  });
}

// Adyasha Chakra, 18 Dec 2026: the same buyer questions give the same count on pages 7, 8 and 10.
for (const [name, report] of REPORTS) {
  test(`${name}: pages 7, 8 and 10 give one count for the buyer questions`, () => {
    const html = pdfHtml(report);
    const counts = new Set<string>();
    for (const n of [7, 8, 10]) {
      const t = text(pageHtml(html, n));
      for (const m of t.matchAll(/(?:answers? or touch(?:es)? on|answers \d+ and touches on) (\d+) of (\d+) (?:buyer )?questions/g)) counts.add(`of ${m[2]}`);
      for (const m of t.matchAll(/touches on \d+ of (\d+) buyer questions/g)) counts.add(`of ${m[1]}`);
    }
    assert.ok(counts.size <= 1, `different totals: ${[...counts].join(', ')}`);
  });

  test(`${name}: page 8 shows no column that is the same on every row`, () => {
    const p8 = pageHtml(pdfHtml(report), 8);
    const rows = [...p8.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].slice(1).map((m) => [...m[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((c) => text(c[1])));
    if (rows.length < 2) return;
    for (let col = 1; col < rows[0].length - 1; col++) assert.ok(new Set(rows.map((r) => r[col])).size > 1, `page 8 column ${col + 1} repeats "${rows[0][col]}" on every row`);
  });
}

// Adyasha Chakra, 18 Dec 2026: every sister brand the report names is flagged.
test('a known sister brand named in the report is flagged on page 9, even if the stored list missed it', () => {
  const r = structuredClone(EXAMPLE_REPORT);
  r.competitors.parentCompany = "L'Oréal";
  r.competitors.sisterBrands = ['CeraVe'];
  r.answers[0].recommendations!.push({ brand: 'La Roche-Posay', why: 'test' });
  const p9 = text(pageHtml(pdfHtml(r), 9));
  assert.match(p9, /Sister brands under L'Oréal, not rivals: CeraVe and La Roche-Posay/);
});

// ---------- V1.2 quality pass (25 Dec 2026): checks 18 to 25 ----------
const PLURAL_ONLY = /\b1 (items|sponsored or affiliate items|answers in all|brand-specific questions|reviews|videos|comments|threads|thread excerpts|Reddit threads|sources|independent sources|excerpts|pages|site pages|questions|buyer questions|answers|opinions|counted opinions|mentions|brands|fixes|recommendations)\b/;
const OVERCLAIM = /\bwill (increase|improve|boost|drive|grow|raise|lift)\b|\bdrives? (sales|growth|revenue|conversion)\b|\bboosts? (sales|revenue|conversion)\b|\bguarantee|\bproves?\b|than customer sentiment supports|Reddit silent/i;
const LEADS = ['Mostly positive', 'Divided', 'Mostly critical'] as const;

for (const [name, report] of REPORTS) {
  const html = pdfHtml(report);
  const web = renderToStaticMarkup(<ReportView report={report} />);
  const all = [prose(html), prose(web)];

  test(`${name}: a count of one takes the singular`, () => {
    for (const t of all) {
      const m = t.match(PLURAL_ONLY);
      assert.equal(m, null, `"${m?.[0]}"`);
    }
  });

  // V1.2 acceptance audit (Aesop, 25 Dec 2026), Adyasha Chakra's release review.
  test(`${name}: page 11 is never empty when the audit measured a gap it can act on`, () => {
    if (report.version < 12) return;
    const measured = report.fixes.filter(isMeasuredFix);
    const unansweredConcern = discoverability(report).rows.some((r) => r.item.source === 'customer_concern' && r.state === 'missing' && report.perception.concerns.some((c) => (c.id === r.item.id || c.label.toLowerCase() === r.item.text.toLowerCase()) && c.evidenceIds.length > 0));
    if (unansweredConcern || namedOnlyInBrandSpecific(report)) {
      assert.ok(report.fixes.length > 0, 'a measured finding gives at least one fix');
      assert.doesNotMatch(prose(pageHtml(html, 11)), /No recommendation could be tied to evidence/);
    }
    if (namedOnlyInBrandSpecific(report) && !report.fixes.some((f) => !isMeasuredFix(f) && f.finding === 'AI visibility')) assert.ok(measured.some((f) => f.finding === 'AI visibility'), 'a fix answers brand-specific-only naming');
    const ids = new Set([...report.evidence.map((e) => e.id), ...report.answers.map((a) => a.id)]);
    for (const f of measured) {
      assert.ok(f.evidenceIds.length > 0 && f.evidenceIds.every((id) => ids.has(id)), `"${f.action}" cites evidence from this audit`);
      assert.equal(f.evidenceBase, MEASURED_BASE);
      assert.doesNotMatch(`${f.action} ${f.why} ${f.expectedImpact}`, OVERCLAIM);
      assert.match(f.expectedImpact, /cannot show|does not measure/, 'a measured fix states what the audit cannot show');
    }
    if (measured.length) assert.match(prose(pageHtml(html, 11)), /Measured in this audit/);
  });

  test(`${name}: perception under ${PERCEPTION_SMALL_SAMPLE} counted opinions is a small sample with low confidence`, () => {
    const m = report.perception.metric;
    if (m.status !== 'scored' || report.perception.detail.raw.counted >= PERCEPTION_SMALL_SAMPLE) return;
    assert.equal(m.confidence, 'low');
    assert.match(prose(pageHtml(html, 1)), /small sample/);
    assert.match(prose(pageHtml(html, 2)), /low confidence, small sample/);
    assert.match(prose(pageHtml(html, 6)), /Small sample/);
  });

  test(`${name}: page 8 never lists the same buyer question twice`, () => {
    const rows = discoverability(report).rows.map((r) => r.item.text);
    for (let i = 0; i < rows.length; i++) for (let j = i + 1; j < rows.length; j++) assert.ok(!sameBuyerQuestion(rows[i], rows[j], report.brand), `"${rows[i]}" and "${rows[j]}"`);
  });

  test(`${name}: page 9 keeps one row per reason for brands not placed`, () => {
    const p9 = pageHtml(html, 9);
    const reasons = new Set(perceptualMap(report).unplaced.map((u) => u.reason));
    assert.ok((p9.match(/class="hatch"/g) ?? []).length <= reasons.size);
  });

  test(`${name}: the report names Gemini, never AI in general, in the readings it shows`, () => {
    for (const d of report.disconnect.disagreements) assert.doesNotMatch(`${d.title} ${d.implication}`, /\bAI\b/);
  });

  test(`${name}: scores are never subtracted or matched in points`, () => {
    for (const t of all) assert.doesNotMatch(t, /\b\d+ points (higher|lower) than (visibility|perception)\b|Visibility and perception are within|broadly in line/);
  });

  test(`${name}: how often Gemini names the brand is said one way`, () => {
    const f = geminiFrequency(report);
    if (!f) return;
    const others = (Object.keys(FREQUENCY_PHRASE) as (keyof typeof FREQUENCY_PHRASE)[]).filter((k) => k !== f).map((k) => FREQUENCY_PHRASE[k]);
    const head = (n: number) => text(pageHtml(html, n).match(/<h2>([\s\S]*?)<\/h2>/)?.[1] ?? '');
    const said = [prose(pageHtml(html, 1)), prose(pageHtml(html, 2)), head(4), head(7), contrastLine(report) ?? '', prose(web).split('\n').slice(0, 30).join(' ')].join(' ');
    for (const phrase of others) assert.ok(!said.includes(`Gemini ${phrase}`), `says "Gemini ${phrase}" but Gemini named it in ${report.visibility.detail.appearances} of ${report.visibility.detail.counted}`);
    if (f !== 'rarely') assert.doesNotMatch(said, /\brarely (put|puts|recommend|name)/, 'no stray "rarely"');
  });

  test(`${name}: the page 6 lead word agrees with the perception score`, () => {
    const h = text(pageHtml(html, 6)).split('\n').slice(0, 4).join(' ');
    const lead = audienceLead(report);
    for (const l of LEADS) {
      if (l === lead) continue;
      assert.ok(!h.includes(`${l}:`) && !h.includes(`${l};`), `page 6 says "${l}" but the reading is ${lead ?? 'no score'}`);
    }
  });

  test(`${name}: the verdict and the page 6 lead word never pull apart`, () => {
    const verdict = executiveHeadline(report);
    const lead = audienceLead(report);
    if (verdict.startsWith('People like it')) assert.equal(lead, 'Mostly positive', `verdict "${verdict}" with page 6 "${lead}"`);
    if (lead === 'Mostly positive') assert.match(verdict, /^People like it/, `page 6 "Mostly positive" with verdict "${verdict}"`);
    if (lead === 'Mostly critical') assert.doesNotMatch(verdict, /like it/);
  });

  // Aesop acceptance audit (25 Dec 2026): named in 0 of 3 generic and 5 of 5 brand-specific questions, the cover said
  // "Gemini recommends it often" and page 4 "Aesop leads the recommendations".
  test(`${name}: naming only in brand-specific questions is never called "often" or "leads"`, () => {
    if (!namedOnlyInBrandSpecific(report)) return;
    const said = [prose(pageHtml(html, 1)), prose(pageHtml(html, 2)), prose(pageHtml(html, 3)), prose(pageHtml(html, 4)), prose(pageHtml(html, 9)), prose(web)].join(' ');
    assert.doesNotMatch(said, /recommends it often|sometimes brings it up|leads the recommendations/);
    assert.match(executiveHeadline(report), /Gemini only names it in its niche\./);
  });

  test(`${name}: no situation label repeats on page 5`, () => {
    const labels = entryRows(report).map((e) => e.label);
    const specific = entryRows(report).filter((e) => e.specific).map((e) => e.label);
    assert.equal(new Set(specific).size, specific.length, `repeated: ${labels.join(', ')}`);
  });

  test(`${name}: "little independent coverage" only on few sources`, () => {
    for (const t of all) {
      for (const m of t.matchAll(/found (\d+) independent customer or reviewer sources?[^.]*\. With little independent coverage/g)) {
        assert.ok(Number(m[1]) < FEW_INDEPENDENT_SOURCES, `"little coverage" on ${m[1]} sources`);
      }
    }
  });

  test(`${name}: no causal, guaranteed or jargon wording`, () => {
    for (const t of all) {
      const m = withoutQuotes(t, report).match(OVERCLAIM);
      assert.equal(m, null, `"${m?.[0]}"`);
    }
  });

  test(`${name}: the voices on page 6 add up to the opinions counted`, () => {
    const m = prose(pageHtml(html, 6)).match(/(\d+) opinions counted; voices: (\d+) customer, (\d+) creator, (\d+) publication/);
    if (!m) return;
    const [counted, ...voices] = m.slice(1).map(Number);
    assert.ok(voices.reduce((a, b) => a + b, 0) <= counted, `voices ${voices.join(' + ')} exceed ${counted} counted`);
  });

  test(`${name}: "why Gemini may not name it" appears only when visibility is below 50`, () => {
    const vis = report.visibility.metric.status === 'scored' ? report.visibility.metric.score : null;
    if (vis !== null && vis >= 50) for (const t of all) assert.doesNotMatch(t, /Why Gemini may not name it/);
  });

  test(`${name}: when neither journey step is weaker, page 7 names both`, () => {
    const h = journeyHeadline(report);
    if (!h.startsWith('Neither step') || report.contentGap.detail.checklist.length === 0 || report.visibility.detail.counted === 0) return;
    assert.match(h, /Gemini names .* in \d+ of \d+ answers, and the site answers or touches on \d+ of \d+ buyer questions/);
  });
}

// Quality pass review (25 Dec 2026): equal, low shares name both steps instead of singling out discovery.
test('page 7: equal shares below half name both steps', () => {
  const r = structuredClone(EXAMPLE_REPORT);
  // 3 of 9 site questions answered or touched on, and Gemini names the brand in 1 of 3 counted answers.
  const v = r.visibility.detail;
  let kept = 0;
  for (const row of v.rows) if (row.state === 'counted' && kept++ >= 3) row.state = 'excluded';
  v.counted = 3;
  v.appearances = 1;
  let touched = 0;
  for (const c of r.contentGap.detail.checklist) {
    if (c.level === 'partial' || c.level === 'clear') c.level = touched++ < 3 ? c.level : 'none';
  }
  const h = journeyHeadline(r);
  assert.match(h, /^Both steps are equally weak: Gemini names Northmere Skin in 1 of 3 answers, and the site answers or touches on 3 of 9 buyer questions$/, h);
});

// A video and its own comments are one source wherever citations are listed (Aesop acceptance audit, page 10 risk box).
test('one citation per independent source: a video and its comments are cited once', () => {
  const r = structuredClone(EXAMPLE_REPORT);
  const video = r.evidence.find((e) => e.kind === 'youtube_video');
  assert.ok(video, 'the example has a video');
  r.evidence.push({ ...video!, id: 'Ecomment', kind: 'youtube_comment', url: `${video!.url}&lc=1`, sourceUrl: video!.url, channel: undefined });
  const c = new Cites(r);
  assert.equal(c.many([video!.id, 'Ecomment'], 3).length, 1);
  // The brand's own pages are still cited one by one.
  const pages = r.evidence.filter((e) => e.kind === 'site_page').slice(0, 2);
  if (pages.length === 2) assert.equal(c.many(pages.map((p) => p.id), 3).length, 2);
});

test('the midline label moves off a bubble it would sit on', () => {
  const aesopLike = SIMULATED_REPORTS.find(([n]) => n.includes('named only in brand-specific'))![1];
  const html = renderToStaticMarkup(<ReportDocument report={aesopLike} backHref="/" auto={false} />);
  assert.match(html, /class="mlx low"/);
});

test('duplicate buyer questions are spotted, different ones are not', () => {
  assert.ok(sameBuyerQuestion('Are the products suitable for sensitive skin?', 'Are Aesop products suitable for sensitive or acne-prone skin?', 'Aesop'));
  assert.ok(!sameBuyerQuestion('Which products make a good gift?', 'Which product should I choose for my skin type?', 'Aesop'));
  assert.ok(!sameBuyerQuestion('Is it vegan?', 'Is it vegan and cruelty-free?', 'X'), 'one shared content word is not enough');
});

// Safari review (25 Dec 2026): the report header puts the brand on its own line; the home page's bracket stays whole;
// the printed sheets fit both A4 and US Letter, because Safari ignores the @page size.
test('the report header puts the brand name on its own line above the grey line', () => {
  const web = renderToStaticMarkup(<ReportView report={EXAMPLE_REPORT} />);
  assert.match(web, /<h1 class="si-h1">[^<]+ <em>What people say about/);
  const css = readFileSync(new URL('../../app/globals.css', import.meta.url), 'utf8');
  assert.match(css, /\.si-mh h1 em \{ display: block;/);
});

test('the home page keeps "(higher = worse)" whole, after a real space', () => {
  const src = readFileSync(new URL('../../app/page.tsx', import.meta.url), 'utf8');
  assert.match(src, /'Content gap severity \(higher = worse\)'/);
  assert.match(src, /\{' '\}\s*<span className="si-nowrap">/);
  const css = readFileSync(new URL('../../app/globals.css', import.meta.url), 'utf8');
  assert.match(css, /\.si-nowrap \{ white-space: nowrap; \}/);
});

test('each printed sheet fits both A4 and US Letter', () => {
  const css = readFileSync(new URL('../../app/globals.css', import.meta.url), 'utf8');
  const print = css.slice(css.indexOf('@page { size: A4'));
  const sheet = /\.si-rp \.pgw, \.si-rp \.pgw\.show \{([^}]+)\}/.exec(print)?.[1] ?? '';
  const mm = (prop: string) => Number(new RegExp(`(?:^|[;\\s])${prop}: ([\\d.]+)mm`).exec(sheet)?.[1]);
  assert.ok(mm('width') <= 210 && mm('width') <= 215.9, 'sheet narrower than both papers');
  assert.ok(mm('height') <= 279.4, 'sheet no taller than US Letter');
  const frame = Number(/box-shadow: 0 0 0 ([\d.]+)mm/.exec(sheet)?.[1]);
  assert.ok(mm('width') + 2 * frame >= 215.9, 'the charcoal frame reaches the edge of the wider paper');
  assert.match(print, /\.si-rp \.pgw:has\(\.page\.grow\) \{ height: auto; min-height: 279mm;/);
});

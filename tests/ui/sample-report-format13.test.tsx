// The illustrative sample report in format 13 (Adyasha Chakra, 28 Dec 2026): liking is ranked like with like, the
// counts agree, and nothing it renders carries an em dash, including text written as an escape.
import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { ReportDocument } from '@/components/report/ReportDocument';
import { ReportView } from '@/components/report/ReportView';
import { EXAMPLE_REPORT } from '@/lib/report/example-report';
import { competitiveHeadline, rivalCountProblems, sentimentComparable } from '@/lib/report/pages';
import { READABLE_REPORT_VERSIONS, REPORT_FORMAT_VERSION } from '@/lib/config';

const decode = (s: string) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&nbsp;/g, ' ');
const prose = (html: string) => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const pdf = prose(renderToStaticMarkup(<ReportDocument report={EXAMPLE_REPORT} backHref="/" auto={false} reportUrl="https://shelf.example/example" />));
const web = prose(renderToStaticMarkup(<ReportView report={EXAMPLE_REPORT} />));

test('the sample report is the current format and is marked illustrative', () => {
  assert.equal(EXAMPLE_REPORT.version, REPORT_FORMAT_VERSION);
  assert.ok(READABLE_REPORT_VERSIONS.includes(EXAMPLE_REPORT.version));
  assert.equal(EXAMPLE_REPORT.illustrative, true);
  assert.equal(EXAMPLE_REPORT.competitors.sentimentBasis, 'review_pages');
});

test('liking is ranked like with like: no "Liking not ranked" anywhere', () => {
  assert.equal(sentimentComparable(EXAMPLE_REPORT), true);
  assert.doesNotMatch(competitiveHeadline(EXAMPLE_REPORT), /Liking not ranked/);
  for (const [where, t] of [['pdf', pdf], ['web', web]] as const) assert.doesNotMatch(t, /Liking not ranked/, where);
  assert.match(pdf, /from one review search per brand, Northmere Skin included/);
});

test('the brand row is from review pages only, with its own small sample, apart from the full perception score', () => {
  const me = EXAMPLE_REPORT.competitors.rows.find((r) => r.isAuditedBrand)!;
  assert.equal(me.sentimentSample, EXAMPLE_REPORT.perception.detail.sample?.counted.reviews);
  assert.ok(me.sentiment.status === 'scored' && me.sentiment.score === Math.round((100 * (3.5 + 0.5 * 1)) / 5.5));
  assert.ok(EXAMPLE_REPORT.perception.metric.status === 'scored' && EXAMPLE_REPORT.perception.metric.score === 72);
});

test('every rival count agrees', () => {
  assert.deepEqual(rivalCountProblems(EXAMPLE_REPORT), []);
});

test('no em dash in anything the sample report renders', () => {
  for (const [where, t] of [['pdf', pdf], ['web', web]] as const) assert.ok(!t.includes('\u2014'), `${where}: ${(t.match(/.{40}\u2014.{40}/) ?? [''])[0]}`);
  assert.match(web, /Touched on, brand claim/);
});

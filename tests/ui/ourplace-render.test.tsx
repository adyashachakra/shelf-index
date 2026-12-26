// The Our Place fixes (Adyasha Chakra, 26 Dec 2026) as the reader sees them: the 12-page report and the web report of
// the real Our Place audit (tests/fixtures/ourplace-d05b41cd.json, see its README), rendered as they are served.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { ReportDocument } from '@/components/report/ReportDocument';
import { ReportView } from '@/components/report/ReportView';
import type { Report } from '@/lib/types';

const REPORT = (JSON.parse(readFileSync(new URL('../fixtures/ourplace-d05b41cd.json', import.meta.url), 'utf8')) as { report: Report }).report;
const decode = (s: string) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&ldquo;|&rdquo;/g, '"').replace(/&nbsp;/g, ' ');
const prose = (html: string) => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const pdf = renderToStaticMarkup(<ReportDocument report={REPORT} backHref="/" auto={false} reportUrl="https://shelf.example/report/x" />);
const web = prose(renderToStaticMarkup(<ReportView report={REPORT} />));
function page(n: number): string {
  const start = pdf.indexOf(`id="page-${n}"`);
  assert.ok(start >= 0, `page ${n} is rendered`);
  const next = pdf.indexOf('id="page-', start + 10);
  return prose(pdf.slice(start, next < 0 ? undefined : next));
}
const appendix = prose(pdf.slice(pdf.indexOf('Evidence appendix')));

test('1. page 10 and the web report: no "few mentions" reason, and 6 of 8 list pages stated as a strength', () => {
  for (const [where, t] of [['page 10', page(10)], ['web', web]] as const) {
    assert.doesNotMatch(t, /few mentions there may be one reason/, where);
    assert.match(t, /A strength: Our Place appears in 6 of the 8 "best of" pages found for 'best high-end always pans 2026'\./, where);
  }
});

test('5. page 9, page 3 and the web report: liking is not ranked across different kinds of source', () => {
  for (const [where, t] of [['page 9', page(9)], ['page 3', page(3)], ['web', web]] as const) {
    assert.match(t, /Liking not ranked: different kinds of sources/, where);
    assert.doesNotMatch(t, /least liked|best liked|most liked/i, where);
  }
  assert.match(page(9), /Our Place's sentiment also reads YouTube and discussions, rivals' one review search each, so liking is not ranked\./);
});

test('6. All-Clad: the appendix and the web table give the same count as the table and the share of voice', () => {
  for (const [where, t] of [['appendix', appendix], ['web', web]] as const) {
    assert.match(t, /Named by Gemini in the brand-specific answers; tier not checked; named in 5 of 8 counted Gemini answers \(recommended in 4\), 3 of them brand-specific/, where);
    assert.doesNotMatch(t, /\(4 answers in all\)|2 of the brand-specific answers/, where);
  }
  assert.match(web, /Named in 5 counted answers/);
  // Page 4 counts answers that recommend it, and says so in its column ("Answers recommending it"): 4, as the reason says.
  assert.match(page(4), /Answers recommending it/);
  assert.match(page(4), /All-Clad 4 20% 4 of 8/);
});

test('8. page 2 (the executive summary) and the web overview say that publications and customers disagree strongly', () => {
  const line = 'Publications and customers disagree strongly: publications score Our Place 79 and customers 19, 60 points apart.';
  assert.ok(page(2).includes(line), page(2).slice(0, 600));
  assert.ok(web.includes(line));
});

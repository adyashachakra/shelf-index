// The Brightland fixes (Adyasha Chakra, 28 Dec 2026) as the reader sees them: the real Brightland report
// (tests/fixtures/brightland-eef92de4.json, see its README), rendered as it is served, web report and 12-page report.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { ReportDocument } from '@/components/report/ReportDocument';
import { ReportView } from '@/components/report/ReportView';
import { forRender } from '@/lib/report/render-ready';
import type { Report } from '@/lib/types';

const REPORT = forRender((JSON.parse(readFileSync(new URL('../fixtures/brightland-eef92de4.json', import.meta.url), 'utf8')) as { report: Report }).report);
const decode = (s: string) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&nbsp;/g, ' ');
const prose = (html: string) => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const pdfHtml = renderToStaticMarkup(<ReportDocument report={REPORT} backHref="/" auto={false} reportUrl="https://shelf.example/report/x" />);
const web = prose(renderToStaticMarkup(<ReportView report={REPORT} />));
function page(n: number): string {
  const start = pdfHtml.indexOf(`id="page-${n}"`);
  assert.ok(start >= 0, `page ${n} is rendered`);
  const next = pdfHtml.indexOf('id="page-', start + 10);
  return prose(pdfHtml.slice(start, next < 0 ? undefined : next));
}

test('6. the web report says six questions were asked, from the data, never "Eight"', () => {
  assert.match(web, /Six shopper questions were put to gemini-3\.5-flash-lite/);
  assert.doesNotMatch(web, /Eight shopper questions/);
});

test('3. shops are shown apart, as where Gemini says to buy, on the web report and page 4', () => {
  const line = "Where Gemini says to buy, not counted as brands: Dean & Deluca (2 answers), Trader Joe's (2), Whole Foods Market (1), Harrods (1).";
  assert.ok(web.includes(line));
  assert.ok(page(4).includes(line));
});

test('3. page 9 compares no shop, no vinegar maker and no "O"; the profile rivals Kosterina and Graza are in the table', () => {
  const p9 = page(9);
  assert.match(p9, /Kosterina/);
  assert.match(p9, /Graza/);
  // No row for them (a row carries its relation under the name), and the unsearched rivals say where the searches went.
  for (const name of ["Trader Joe's", 'Giusti', 'O']) assert.doesNotMatch(p9, new RegExp(`${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} (Direct|Indirect) rival`), name);
  assert.match(p9, /went to Trader Joe's, Giusti, O, which are no longer counted as rivals/);
});

test('4. publications, not people: the cover, page 2 and the verdict', () => {
  assert.match(page(1), /Publications 100 \(higher is better\)/);
  assert.match(page(2), /Publications like it\. Gemini doesn't bring it up\./);
  assert.match(page(2), /with the publications that cover it/);
  for (const n of [1, 2]) assert.doesNotMatch(page(n), /\bPeople (like|have|100)\b|with the people who discuss it/, `page ${n}`);
});

test('5. the saved report names the counted sources a new audit sets aside', () => {
  assert.match(web, /3 sources counted in the perception score are not independent reviews/);
});

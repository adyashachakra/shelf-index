import type { ReactNode } from 'react';
import {
  audienceHeadline,
  Cites,
  competitiveHeadline,
  complaintsFromMixedOnly,
  countWord,
  diagnosisParts,
  discoverability,
  fixEvidence,
  entryRows,
  executiveHeadline,
  findingsOfFix,
  findingsWithoutFix,
  journeyHeadline,
  mapReading,
  opinionSources,
  opinionSplit,
  owns,
  patternStatement,
  PAGE_TITLES,
  perceptualMap,
  rankedGaps,
  restateCounts,
  restsOn,
  scoreOf,
  shareHeadline,
  shareOfVoice,
  shownThemes,
  suggestedOrder,
  tallyFor,
  trustSignals,
  wholeOrNothing,
  wholeSentences,
} from '@/lib/report/pages';
import { keptUntilIso } from '@/lib/report/dates';
import { tallyText } from '@/lib/report/sources';
import { LocalTime } from '../site/LocalTime';
import type { CiteKind, ClaimKind } from '@/lib/report/pages';
import type { Metric, Report } from '@/lib/types';
import { OpinionUnits, PerceptualMap, ShareOfVoice } from './visuals';

/* The approved prototype's 12-page report (report.js), built from a saved report. Page n of 12 is one A4
   sheet; detail that does not fit goes to the evidence appendix, which follows page 12. */

// No text is ever cut short in the report or the PDF (brief, 16 Dec 2026): long text wraps, and a stored text an
// earlier step already cut is shown as its whole sentences only (wholeOrNothing, wholeSentences).
const HIGHER_WORSE = 'higher = worse';
const lc = (s: string) => s.toLowerCase();

/** Which kinds of evidence may stand behind each kind of claim (checked on every report by the integrity tests). */
export const CLAIM_ACCEPTS: Record<Exclude<ClaimKind, 'none'>, CiteKind[]> = {
  people: ['audience'],
  ai: ['gemini'],
  site: ['site'],
  'people+ai': ['audience', 'gemini'],
};

/**
 * Footnote numbers. With a claim, the numbers keep only citations of a kind that can support that claim, and the
 * kinds are written on the element so the automatic checks can confirm every citation fits the claim it sits on.
 */
function Fn({ ns, claim, c }: { ns: (number | null)[]; claim?: Exclude<ClaimKind, 'none'>; c?: Cites }) {
  let list = ns.filter((n): n is number => n !== null);
  if (claim && c) list = list.filter((n) => CLAIM_ACCEPTS[claim].includes(c.list[n - 1].kind));
  if (list.length === 0) return null;
  if (!claim || !c) return <span className="fn">{list.join(',')}</span>;
  return (
    <span className="fn" data-claim={claim} data-kinds={list.map((n) => c.list[n - 1].kind).join(',')}>
      {list.join(',')}
    </span>
  );
}

/** Collects the citation numbers used on one page, for its cite line. */
class PageCites {
  used: number[] = [];
  constructor(private c: Cites) {}
  ev(id: string) {
    const n = this.c.ev(id);
    if (n !== null && !this.used.includes(n)) this.used.push(n);
    return n;
  }
  many(ids: string[], max = 3) {
    const ns = this.c.many(ids, max);
    for (const n of ns) if (!this.used.includes(n)) this.used.push(n);
    return ns;
  }
  page(url: string, label: string, quote?: string) {
    const n = this.c.page(url, label, quote);
    if (!this.used.includes(n)) this.used.push(n);
    return n;
  }
  line(c: Cites): string {
    const shown = this.used.slice(0, 8).map((n) => `${n} ${c.list[n - 1].brief}`);
    if (shown.length === 0) return '';
    return `Sources: ${shown.join(' · ')}${this.used.length > 8 ? ` and ${this.used.length - 8} more` : ''}. Full list in the evidence appendix.`;
  }
}

function Page({ n, report, children, cites, pc, note }: { n: number; report: Report; children: ReactNode; cites: Cites; pc?: PageCites; note?: string }) {
  const line = pc?.line(cites);
  return (
    <article className="page" id={`page-${n + 1}`} aria-label={`Page ${n + 1} of 12: ${PAGE_TITLES[n]}`}>
      <div className="rh">
        <span>Shelf Index, {report.brand}</span>
        <span>{PAGE_TITLES[n]}</span>
      </div>
      {children}
      {note || line ? (
        <p className="cite">
          {note}
          {note && line ? ' ' : ''}
          {line}
        </p>
      ) : null}
      <div className="rf">
        <span>
          Report {report.id.slice(0, 8)}, kept until <LocalTime iso={keptUntilIso(report.createdAt)} />
          {report.illustrative ? '. Illustrative example' : ''}
        </span>
        <span>{n + 1} / 12</span>
      </div>
    </article>
  );
}

function Sbox({ cap, n, sub, zero }: { cap: string; n: string; sub: string; zero?: boolean }) {
  return (
    <div className="sbox">
      <span className="k">{cap}</span>
      <b className={`n${zero ? ' zero' : ''}`}>{n}</b>
      <span>{sub}</span>
    </div>
  );
}

/** A headline finding in running text: "perception", but "AI visibility" keeps its capitals. */
const findingWord = (f: string) => (f.startsWith('AI') ? f : lc(f));

function listWords(xs: string[]): string {
  return xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`;
}

function metricText(m: Metric): string {
  return m.status === 'scored' ? String(m.score) : 'n/a';
}

export interface AppendixItem {
  key: string;
  /** A section label, kept on the same sheet as the item after it. */
  heading?: boolean;
  node: ReactNode;
}

// reportUrl: the report's full address, added to the cover so the PDF leads back to the live report (PD-23).
export function buildReportPages(report: Report, reportUrl?: string): { pages: ReactNode[]; appendix: AppendixItem[] } {
  const c = new Cites(report);
  const pages: ReactNode[] = [];
  const v = report.visibility.detail;
  const sov = shareOfVoice(report);
  const own = sov.rows.find((r) => r.audited);
  const vis = scoreOf(report.visibility.metric);
  const per = scoreOf(report.perception.metric);
  const gap = scoreOf(report.contentGap.metric);
  const o = opinionSplit(report);
  const d = discoverability(report);
  const fixes = suggestedOrder(report);
  const entries = entryRows(report);
  const counted = entries.filter((e) => e.counted);
  const ownFirst = counted.filter((e) => e.own);
  const ownsMap = owns(report);
  const map = perceptualMap(report);
  const t = trustSignals(report);
  const gaps = rankedGaps(report);

  /* 1 Cover */
  pages.push(
    <article className="page cover grain" id="page-1" aria-label="Page 1 of 12: Cover" key="p1">
      <div className="cvtop">
        <span>Shelf Index</span>
        <span>Brand intelligence report</span>
      </div>
      {/* The three lenses of the audit: the verdict in front, the three scores on the cards behind. */}
      <div className="cvstack">
        <i>
          <span className="cvlab">AI {own ? `${own.pct}%` : 'n/a'}</span>
        </i>
        <i>
          <span className="cvlab">
            People {metricText(report.perception.metric)} · Site gap {metricText(report.contentGap.metric)} ({HIGHER_WORSE})
          </span>
        </i>
        <i>
          <span className="cvlab">Verdict</span>
          <b className="cvverdict">{executiveHeadline(report)}</b>
        </i>
      </div>
      <div className="cvbot">
        <h1>{report.brand}</h1>
        <div className="cvn">
          <span>
            <b>{own ? `${own.pct}%` : 'n/a'}</b>share of voice in AI answers
          </span>
          <span>
            <b>{metricText(report.perception.metric)}</b>perception
          </span>
          <span>
            <b>{metricText(report.contentGap.metric)}</b>content gap, {HIGHER_WORSE}
          </span>
        </div>
        <p>
          {report.category.label}, audited <LocalTime iso={report.createdAt} />. Report {report.id.slice(0, 8)}, kept until <LocalTime iso={keptUntilIso(report.createdAt)} />
          {reportUrl && !report.illustrative ? ` at ${reportUrl}` : ''}.
          {report.illustrative ? ' Illustrative example: every brand, quote and number is invented.' : ''}
        </p>
      </div>
      <p className="cvby">Designed and directed by Adyasha Chakra</p>
    </article>,
  );

  /* 2 Executive summary */
  {
    const pc = new PageCites(c);
    const parts = diagnosisParts(report);
    const people = parts.find((p) => p.claim === 'people')?.ids ?? [];
    const asked = parts.find((p) => p.claim === 'ai')?.ids ?? [];
    const top3 = fixes.slice(0, 3);
    pages.push(
      <Page n={1} report={report} cites={c} pc={pc} key="p2" note="Three separate scores, never combined. Fixes are hypotheses, tested by a second audit.">
        <p className="k">Executive summary</p>
        <h2>{executiveHeadline(report)}</h2>
        <p className="lead">
          {parts.slice(0, -1).map((p, i) => (
            <span key={i}>
              {i > 0 ? ' ' : ''}
              {p.text}
              {p.claim !== 'none' ? <Fn ns={pc.many(p.ids, 2)} claim={p.claim} c={c} /> : null}
            </span>
          ))}{' '}
          <span className="g">{parts.at(-1)?.text}</span>
        </p>
        <div className="g3">
          <Sbox cap="AI share of voice" n={own ? `${own.pct}%` : 'n/a'} sub={`of ${sov.total} brand mentions`} zero={own?.mentions === 0} />
          <Sbox cap="Perception" n={per === null ? 'n/a' : String(per)} sub={report.perception.metric.status === 'scored' ? `of 100, ${report.perception.metric.confidence} confidence` : 'insufficient data'} />
          <Sbox cap="Content gap" n={gap === null ? 'n/a' : String(gap)} sub={`severity, ${HIGHER_WORSE}; ${d.rows.length} buyer questions`} />
        </div>
        {report.disconnect.status === 'assessed' && report.disconnect.headline ? (
          <p>
            {report.disconnect.headline}
            <Fn ns={[...pc.many(people, 1), ...pc.many(asked, 1)]} claim="people+ai" c={c} />
          </p>
        ) : null}
        {top3.length > 0 ? (
          <>
            <p className="k">{countWord(top3.length, 'move')}</p>
            <table className="t">
              <tbody>
                {top3.map((f, i) => (
                  <tr key={f.action}>
                    <td style={{ width: '5%' }}>{'ABC'[i]}</td>
                    <td>
                      <b>{f.action}</b>
                      <Fn ns={pc.many(fixEvidence(report, f), 1)} />
                    </td>
                    <td style={{ width: '15%' }}>{f.effort} effort</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        ) : null}
      </Page>,
    );
  }

  /* 3 Brand at a glance */
  {
    const firstFor = ownFirst[0]?.intent;
    const rows: [string, string, string][] = [
      ['AI visibility', vis === null ? 'Not scored in this audit' : `Named in ${v.appearances} of ${v.counted} counted questions${firstFor ? `; first for "${firstFor}"` : ''}`, 'Live, Gemini only'],
      ['Category demand', `Named first in ${ownFirst.length} of ${counted.length} buying situations`, 'Live'],
      ['People', per === null ? 'Too few opinions for a score' : `${per} perception; ${shownThemes(report).praise.length ? `praise for ${shownThemes(report).praise.slice(0, 3).map((p) => lc(p.label)).join(', ')}` : 'no praise theme met the two-source rule'}`, 'Live'],
      ['Proof', t.claims.total ? `${t.claims.supported} of ${t.claims.total} of Gemini's statements supported, ${t.claims.contradicted} contradicted${t.discussions === 0 ? '; Reddit silent' : ''}` : 'No statements checked', 'Live'],
      ['Product pages', d.rows.length ? `${d.missing} of ${d.rows.length} buyer questions unanswered; content gap ${gap === null ? 'n/a' : gap}, ${HIGHER_WORSE}` : 'Site not checked', 'Live'],
      ['Rivals', lc(competitiveHeadline(report)).replace(/^./, (x) => x.toUpperCase()), 'Live'],
      ['Search and SEO', 'Not checked', 'Planned'],
      ['History', 'First audit in this report', 'Planned'],
    ];
    pages.push(
      <Page n={2} report={report} cites={c} key="p3" note="Each lens is a separate measurement. Planned lenses are not part of this audit.">
        <p className="k">Brand at a glance</p>
        <h2>Where the brand stands today</h2>
        <table className="t">
          <thead>
            <tr>
              <th>Lens</th>
              <th>Finding</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r[0]} className={r[2] === 'Planned' ? 'hatch' : ''}>
                <td>{r[0]}</td>
                <td>{r[1]}</td>
                <td>{r[2]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Page>,
    );
  }

  /* 4 AI visibility and share of voice */
  {
    const pc = new PageCites(c);
    for (const e of counted.slice(0, 8)) pc.ev(e.answerId);
    pages.push(
      <Page
        n={3}
        report={report}
        cites={c}
        pc={pc}
        key="p4"
        note={`${sov.total} mentions across ${sov.counted} counted Gemini answers. A mention is a brand Gemini recommends in an answer; brands it names without recommending, including any it warns against, are not counted${v.excluded ? `; ${v.excluded} question${v.excluded === 1 ? '' : 's'} excluded as outside the brand's range` : ''}. ${report.visibility.metric.status === 'scored' ? `Visibility ${report.visibility.metric.score}, ${report.visibility.metric.confidence} confidence.` : ''}`}
      >
        <p className="k">AI visibility and share of voice</p>
        <h2>{shareHeadline(report)}</h2>
        <ShareOfVoice report={report} compact />
        <table className="t">
          <thead>
            <tr>
              <th>Brand</th>
              <th>Mentions</th>
              <th>Share</th>
              <th>Answers naming it</th>
            </tr>
          </thead>
          <tbody>
            {[...sov.rows.filter((r) => !r.audited).slice(0, 12), ...sov.rows.filter((r) => r.audited)].map((r) => (
              <tr key={r.brand} className={r.audited ? 'me' : ''}>
                <td>{r.brand}</td>
                <td>{r.mentions}</td>
                <td>{r.pct}%</td>
                <td>
                  {r.mentions} of {sov.counted}
                </td>
              </tr>
            ))}
            {sov.rows.filter((r) => !r.audited).length > 12 ? (
              <tr>
                <td>{sov.rows.filter((r) => !r.audited).length - 12} other brands</td>
                <td>{sov.rows.filter((r) => !r.audited).slice(12).reduce((n, r) => n + r.mentions, 0)}</td>
                <td colSpan={2}>one or two answers each</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </Page>,
    );
  }

  /* 5 Category entry points */
  {
    const pc = new PageCites(c);
    pages.push(
      <Page n={4} report={report} cites={c} pc={pc} key="p5" note="The owner is the brand Gemini named first for that question, in one answer each.">
        <p className="k">Category entry points</p>
        <h2>The buying situations, and who owns them</h2>
        <p>
          Category entry points are the moments and needs that bring a shopper to the category. A brand linked to more of them comes to mind more often.
          Each row is a situation from the audit questions and the brand Gemini names first. {report.brand} is named first in {ownFirst.length} of {counted.length}.
        </p>
        <table className="t">
          <thead>
            <tr>
              <th>Situation</th>
              <th>Owned by</th>
              <th>{report.brand}</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.question} className={e.own ? 'me' : e.counted ? '' : 'hatch'}>
                <td>
                  {e.intent.charAt(0).toUpperCase() + e.intent.slice(1)}
                  <Fn ns={[pc.ev(e.answerId)]} />
                </td>
                <td>{e.first ?? 'No brand named'}</td>
                <td>{e.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Page>,
    );
  }

  /* 6 Voice of the buyer */
  {
    const pc = new PageCites(c);
    const themes = shownThemes(report);
    const drivers = [...themes.praise.slice(0, 3).map((x) => ({ x, tone: 'Praise' })), ...themes.complaints.slice(0, 3).map((x) => ({ x, tone: 'Complaint' }))];
    const read = opinionSources(report);
    const by = report.perception.detail.byVoice;
    pages.push(
      <Page
        n={5}
        report={report}
        cites={c}
        pc={pc}
        key="p6"
        note={`${o.counted} opinions counted; voices: ${by.customer} customer, ${by.creator} creator, ${by.publication} publication. The opinions read about the brand are ${tallyText(read)}. A theme is shown only when it rests on at least two independent sources (a separate author or site; a video and its comments are one source).`}
      >
        <p className="k">Voice of the buyer</p>
        <h2>{audienceHeadline(report)}</h2>
        <OpinionUnits report={report} compact />
        {complaintsFromMixedOnly(report) ? (
          <p>
            No counted opinion was negative. The complaint{themes.complaints.length === 1 ? ` about ${lc(themes.complaints[0].label)} comes` : 's come'} from mixed opinions: people who liked{' '}
            {report.brand} but raised {themes.complaints.length === 1 ? 'this' : 'these'} point{themes.complaints.length === 1 ? '' : 's'}.
          </p>
        ) : null}
        <p className="k">What drives the opinions</p>
        {drivers.length === 0 ? (
          <p>No praise or complaint theme had two independent sources in this audit.</p>
        ) : (
          <table className="t">
            <tbody>
              {drivers.map(({ x, tone }) => (
                <tr key={`${tone}-${x.label}`} className={tone === 'Complaint' ? 'bad' : ''}>
                  <td style={{ width: '30%' }}>
                    {tone}: {x.label}
                  </td>
                  <td>
                    {x.quote && wholeOrNothing(x.quote.text) ? <>&ldquo;{wholeOrNothing(x.quote.text)}&rdquo;, </> : null}
                    {tallyFor(report, x.evidenceIds)}
                    <Fn ns={pc.many(x.evidenceIds, 2)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Page>,
    );
  }

  /* 7 Trust and the decision journey */
  {
    const pc = new PageCites(c);
    const contradicted = report.claims.filter((x) => x.verdict === 'contradicted');
    const head = journeyHeadline(report);
    pages.push(
      <Page n={6} report={report} cites={c} pc={pc} key="p7" note="Steps are the audit's own measures at each stage, not observed shopper behaviour. No drop-off is measured.">
        <p className="k">Trust and the decision journey</p>
        <h2>{head}</h2>
        <table className="t">
          <thead>
            <tr>
              <th>Stage</th>
              <th>What the shopper does</th>
              <th>What they find</th>
            </tr>
          </thead>
          <tbody>
            <tr className={v.appearances === 0 ? 'bad' : ''}>
              <td>Discover</td>
              <td>Asks AI an everyday question</td>
              <td>
                Named in {v.appearances} of {v.counted} answers
              </td>
            </tr>
            <tr className={d.missing > d.rows.length / 2 ? 'bad' : ''}>
              <td>Consider</td>
              <td>Visits the site to check fit</td>
              <td>{d.rows.length ? `${d.answered + d.partial} of ${d.rows.length} questions answered or touched on` : 'Site not checked'}</td>
            </tr>
            <tr>
              <td>Validate</td>
              <td>Looks for reviews and talk</td>
              <td>
                {t.reviews} reviews, {t.videos} videos, {t.discussions} Reddit threads read
              </td>
            </tr>
          </tbody>
        </table>
        <p className="k">Trust signals</p>
        <table className="t">
          <tbody>
            <tr>
              <td style={{ width: '22%' }}>Claims</td>
              <td>
                {t.claims.total ? `${t.claims.supported} of ${t.claims.total} supported, ${t.claims.contradicted} contradicted, ${t.claims.unverified} could not be checked` : 'None checked'}
                {contradicted[0] ? (
                  <>
                    . Contradicted: &ldquo;{contradicted[0].text}&rdquo;
                    <Fn ns={[contradicted[0].evidenceId ? pc.ev(contradicted[0].evidenceId) : contradicted[0].url ? pc.page(contradicted[0].url, 'Source contradicting Gemini', contradicted[0].quote) : null]} />
                  </>
                ) : null}
              </td>
            </tr>
            <tr>
              <td>Social proof</td>
              <td>
                {t.reviews} reviews, {t.videos} videos, {t.comments} comments read{t.sponsored ? `; ${t.sponsored} sponsored or affiliate items flagged` : ''}
              </td>
            </tr>
            <tr>
              <td>Community</td>
              <td>{t.discussions ? `Reddit: ${t.discussions} thread excerpts read` : 'Reddit: 0 threads. Unavailable, not negative'}</td>
            </tr>
          </tbody>
        </table>
        {report.perception.concerns.length > 0 ? (
          <>
            <p className="k">Questions customers raise before buying</p>
            <table className="t">
              <tbody>
                {report.perception.concerns.slice(0, 3).map((x) => (
                  <tr key={x.id}>
                    <td>
                      {x.label}
                      <Fn ns={pc.many(x.evidenceIds, 2)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        ) : null}
      </Page>,
    );
  }

  /* 8 Product discoverability */
  {
    const pc = new PageCites(c);
    const shown = gaps.slice(0, 9);
    const head = d.rows.length === 0 ? 'The site was not checked in this audit' : d.missing === 0 ? 'The site answers every buyer question checked' : `${d.missing} of ${d.rows.length} buyer questions not found on the ${report.contentGap.detail.pagesRead} site pages read`;
    pages.push(
      <Page
        n={7}
        report={report}
        cites={c}
        pc={pc}
        key="p8"
        note={`${report.contentGap.detail.pagesRead} pages from ${report.contentGap.detail.domain ?? 'the site'}. Not found means not on the pages read. Gaps where a rival is named first are listed first.${gap !== null ? ` Content gap severity ${gap} (${HIGHER_WORSE}).` : ''}${gaps.length > shown.length ? ` ${gaps.length - shown.length} more in the appendix.` : ''}`}
      >
        <p className="k">Product discoverability</p>
        <h2>{head}</h2>
        <table className="t">
          <thead>
            <tr>
              <th>Buyer question</th>
              <th>Why shoppers ask</th>
              <th>Named first instead</th>
              <th>On the site</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((g) => (
              <tr key={g.item.id} className={g.state === 'missing' ? 'me' : g.state === 'uncertain' ? 'hatch' : ''}>
                <td>{g.item.text}</td>
                <td>{g.why}</td>
                <td>{g.rival ?? (g.item.source === 'customer_concern' ? 'n/a' : '–')}</td>
                <td className="nw">
                  {g.state === 'answered' ? 'Answered' : g.state === 'partial' ? 'Touched on' : g.state === 'missing' ? 'Not found' : 'Could not judge'}
                  {g.item.url && g.state !== 'missing' ? <Fn ns={[pc.page(g.item.url, `Brand page: ${g.item.url}`, g.item.quote)]} /> : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Page>,
    );
  }

  /* 9 Competitive landscape */
  {
    const pc = new PageCites(c);
    for (const p of map.points) pc.many(p.evidenceIds, 1);
    // How many counted opinions each sentiment score rests on, so a small rival sample is visible beside its score.
    const sampleOf = (name: string): number | null => report.competitors.rows.find((r) => lc(r.name) === lc(name))?.sentimentSample ?? null;
    pages.push(
      <Page n={8} report={report} cites={c} pc={pc} key="p9" note="Two separate scores per brand, never combined. Rival sentiment rests on smaller samples.">
        <p className="k">Competitive landscape</p>
        <h2>{competitiveHeadline(report)}</h2>
        <PerceptualMap report={report} page />
        <table className="t">
          <thead>
            <tr>
              <th>Brand</th>
              <th>AI visibility</th>
              <th>Sentiment (opinions)</th>
              <th>Owns</th>
              <th>Reading</th>
            </tr>
          </thead>
          <tbody>
            {map.points.map((p) => (
              <tr key={p.name} className={p.audited ? 'me' : ''}>
                <td>{p.name}</td>
                <td>{p.visibility}</td>
                <td>
                  {p.sentiment}
                  {sampleOf(p.name) !== null ? ` (${sampleOf(p.name)})` : ''}
                </td>
                <td>{(ownsMap.get(lc(p.name)) ?? []).join(', ') || '–'}</td>
                <td>{mapReading(p.visibility, p.sentiment)}</td>
              </tr>
            ))}
            {map.unplaced.map((u) => (
              <tr key={u.name} className="hatch">
                <td>{u.name}</td>
                <td colSpan={4}>Not placed: {u.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Page>,
    );
  }

  /* 10 Positioning and opportunities */
  {
    const pc = new PageCites(c);
    const bp = report.brandProfile;
    const pos = report.contentGap.detail.positioning.slice(0, 2);
    const cards = [
      ...report.disconnect.disagreements.map((x) => ({
        title: x.title,
        tag: x.kind === 'risk' ? 'Risk' : x.kind === 'opportunity' ? 'Opportunity' : 'Disagreement',
        body: x.implication,
        ns: pc.many([...x.audienceEvidenceIds, ...x.geminiEvidenceIds], 2),
      })),
      ...report.betweenTheLines
        .filter((x) => x.status === 'observed')
        .map((x) => ({
          // Stated as a complete finding from the measured values, never as the check's question.
          title: restateCounts(patternStatement(report, x), report, x.evidence.map((e) => e.id)),
          tag: x.strength === 'tentative' ? 'Possible pattern, limited evidence' : 'Observed pattern',
          body: x.whyItMatters ?? x.implication ?? '',
          ns: pc.many(x.evidence.map((e) => e.id), 2),
        })),
    ].slice(0, 3);
    const head = bp?.knownFor?.length ? `Known for ${lc(bp.knownFor.slice(0, 2).join(' and '))}` : 'Where people and AI part ways';
    pages.push(
      <Page n={9} report={report} cites={c} pc={pc} key="p10" note="Opportunities are read from the findings and are hypotheses, not measured outcomes.">
        <p className="k">Positioning and opportunities</p>
        <h2>{head}</h2>
        <div className="g2">
          <div className="sbox">
            <span className="k">How Gemini describes it</span>
            <p>
              {bp ? wholeSentences(bp.description, 200) || 'Not available in this audit.' : 'Not available in this audit.'}
              {bp ? <Fn ns={[pc.ev('GP')]} /> : null}
            </p>
          </div>
          <div className="sbox">
            <span className="k">How its own site positions it</span>
            {pos.length === 0 ? (
              <p>No positioning statement could be verified on the pages read.</p>
            ) : (
              pos.map((x) => (
                <p key={x.statement}>
                  {x.statement}
                  <Fn ns={[pc.page(x.ref.url, `Brand page: ${x.ref.url}`, x.ref.quote)]} />
                </p>
              ))
            )}
          </div>
        </div>
        {cards.map((x) => (
          <div className="sbox" key={x.title}>
            <span className="k">{x.tag}</span>
            <h3>
              {x.title}
              <Fn ns={x.ns} />
            </h3>
            {x.body ? <p>{x.body}</p> : null}
          </div>
        ))}
      </Page>,
    );
  }

  /* 11 Recommendations and plan */
  {
    const pc = new PageCites(c);
    const main = fixes.slice(0, 3);
    const uncovered = findingsWithoutFix(report);
    pages.push(
      <Page
        n={10}
        report={report}
        cites={c}
        pc={pc}
        key="p11"
        note={`Suggested order from priority and effort, one fix a week; not a confirmed plan. Dependencies are not recorded in this audit.${fixes.length > main.length ? ` ${fixes.length - main.length} more fixes in the appendix.` : ''}`}
      >
        <p className="k">Recommendations and plan</p>
        <h2>{fixes.length ? `${fixes.length} fix${fixes.length === 1 ? '' : 'es'}, in the order to try them` : 'No recommendation could be tied to evidence'}</h2>
        {main.length > 0 ? (
          <>
            <table className="t">
              <thead>
                <tr>
                  <th>Fix</th>
                  <th>Why, from the evidence</th>
                  <th>Effort</th>
                  <th>Hypothesis to test</th>
                </tr>
              </thead>
              <tbody>
                {main.map((f) => (
                  <tr key={f.action}>
                    <td style={{ width: '27%' }}>
                      <b>{f.action}</b>
                      <span className="g fixfor">Answers: {findingsOfFix(report, f).map(findingWord).join(', ') || 'no headline finding'}</span>
                    </td>
                    <td>
                      {f.why}
                      <Fn ns={pc.many(fixEvidence(report, f), 2)} />
                      <span className="g fixfor">Rests on {restsOn(report, f)}</span>
                    </td>
                    <td style={{ width: '10%' }}>{f.effort}</td>
                    <td style={{ width: '27%' }}>{f.expectedImpact}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <table className="t">
              <thead>
                <tr>
                  <th>Week</th>
                  <th>Suggested task</th>
                </tr>
              </thead>
              <tbody>
                {main.map((f, i) => (
                  <tr key={f.action}>
                    <td style={{ width: '14%' }}>Week {i + 1}</td>
                    <td>{f.action}</td>
                  </tr>
                ))}
                <tr>
                  <td>Then</td>
                  <td>Once the fixes are live, run a new audit and compare the three scores with these.</td>
                </tr>
              </tbody>
            </table>
          </>
        ) : (
          <p>{report.fixesNote ?? 'No recommendation could be tied to evidence in this audit.'}</p>
        )}
        {uncovered.length > 0 ? (
          <p className="nofix">
            No evidence-backed fix yet for {listWords(uncovered.map(findingWord))}. The audit shows where {report.brand} stands on {uncovered.length === 1 ? 'this finding' : 'these findings'}, not why, so no fix is proposed.
          </p>
        ) : null}
      </Page>,
    );
  }

  /* 12 Method, limits and what is next */
  {
    const m = report.methodology;
    const s = report.perception.detail.sample.read;
    const rows: [string, string][] = [
      ['Model', `${m.model} through the Gemini API, one run per question`],
      ['Questions', `${m.questions.planned} unbranded, ${m.questions.counted} counted, ${m.questions.excluded} excluded`],
      ['Themes', '2 or more independent sources each'],
      ['Opinions', `Reddit ${s.discussions} excerpts; ${s.reviews} reviews; YouTube ${s.videos} videos, ${s.comments} comments`],
      ['Site', `${m.sitePages} pages found through search, not a full crawl`],
      ['Requests', `${m.geminiRequests} Gemini requests, ${m.tavilyCreditsUsed} search credits`],
    ];
    pages.push(
      <Page n={11} report={report} cites={c} key="p12">
        <p className="k">Method, limits and what is next</p>
        <h2>How this report was made</h2>
        <table className="t">
          <tbody>
            {rows.map((r) => (
              <tr key={r[0]}>
                <td style={{ width: '22%' }}>{r[0]}</td>
                <td>{r[1]}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="k">Limits</p>
        <ul className="cl">
          {m.limitations.slice(0, 4).map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
        <p className="k">Planned, not in this report</p>
        <p>Search and SEO; other AI assistants; history between audits; a measured re-audit check and dependencies for each fix.</p>
        <p className="k">Citations</p>
        <p>{c.list.length} citations are numbered through this report and listed in full, with links, in the evidence appendix that follows.</p>
      </Page>,
    );
  }

  /* Evidence appendix: one item per source, fix or answer. The reader lays the items out on whole
     A4 sheets (AppendixPages), moving an item that does not fit to the next sheet, never splitting it. */
  const answers = report.answers.filter((a) => a.status === 'answered' && a.answer);
  const appendix: AppendixItem[] = [];
  for (const x of c.list) {
    appendix.push({
      key: `c${x.n}`,
      node: (
        <div className="apx-row">
          <span className="apx-n">{x.n}</span>
          <span>
            {x.label}
            {x.askedAt ? (
              <span className="g">
                . asked <LocalTime iso={x.askedAt} />
              </span>
            ) : null}
            {x.detail ? <span className="g">. {x.detail}</span> : null}
            {x.url ? (
              <span className="apx-url">
                {' '}
                {report.illustrative ? `${x.url} (example address)` : <a href={x.url}>{x.url}</a>}
              </span>
            ) : null}
          </span>
        </div>
      ),
    });
  }
  if (gaps.length > 9) {
    appendix.push({ key: 'h-gaps', heading: true, node: <p className="k">Buyer questions not shown on page 8</p> });
    for (const g of gaps.slice(9)) {
      appendix.push({
        key: `g-${g.item.id}`,
        node: (
          <p className="apx-line">
            {g.item.text}: {g.state === 'answered' ? 'answered' : g.state === 'partial' ? 'touched on' : g.state === 'missing' ? 'not found' : 'could not judge'}
          </p>
        ),
      });
    }
  }
  if (fixes.length > 0) {
    appendix.push({ key: 'h-fixes', heading: true, node: <p className="k">Recommendations in full</p> });
    fixes.forEach((f, i) => {
      appendix.push({
        key: `f-${i}`,
        node: (
          <div className="apx-ans">
            <b>
              {i + 1}. {f.action}
            </b>
            <p>{f.why}</p>
            <p className="g">
              Hypothesis: {f.expectedImpact} Order {i + 1} of {fixes.length}, {f.effort.toLowerCase()} effort. Answers: {findingsOfFix(report, f).map(findingWord).join(', ') || 'no headline finding'}. Rests on: {restsOn(report, f)}.
            </p>
          </div>
        ),
      });
    });
    if (report.fixesNote) appendix.push({ key: 'f-note', node: <p className="g">{report.fixesNote}</p> });
  }
  if (answers.length > 0) {
    appendix.push({ key: 'h-answers', heading: true, node: <p className="k">Gemini&apos;s answers, as saved</p> });
    for (const a of answers) {
      appendix.push({
        key: `a-${a.id}`,
        node: (
          <div className="apx-ans">
            <b>
              {a.id}. {a.question}
            </b>
            <p>{a.answer}</p>
          </div>
        ),
      });
    }
  }

  return { pages, appendix };
}

import type { ReactNode } from 'react';
import {
  answersOf,
  audienceHeadline,
  Cites,
  competitiveHeadline,
  complaintsFromMixedOnly,
  countWord,
  namedOnlyInBrandSpecific,
  nOf,
  rivalReason,
  diagnosisParts,
  discoverability,
  fixEvidence,
  entryRows,
  executiveHeadline,
  findingWord,
  findingsWithoutFix,
  HOW_CALCULATED,
  KIND_LABEL,
  reasonText,
  sisterBrandsShown,
  isSisterRival,
  listWords,
  journeyHeadline,
  mapReading,
  noFixReasons,
  NOT_COMPARABLE,
  opinionSources,
  opinionSplit,
  owns,
  patternStatement,
  PAGE_TITLES,
  perceptualMap,
  proofLine,
  rejectedReason,
  sentenceCase,
  questionKinds,
  rankedGaps,
  restateCounts,
  restsOn,
  scoreOf,
  shareHeadline,
  shareOfVoice,
  shownThemes,
  SMALL_SAMPLE,
  splitSentence,
  statementPhrase,
  suggestedOrder,
  tallyFor,
  trustSignals,
  wholeOrNothing,
  wholeSentences,
  listCheckLine,
  voiceWords,
  sentimentComparable,
  voiceGap,
  voiceGapLine,
} from '@/lib/report/pages';
import { keptUntilIso } from '@/lib/report/dates';
import { sourceTally, tallyText } from '@/lib/report/sources';
import { LocalTime } from '../site/LocalTime';
import type { CiteKind, ClaimKind } from '@/lib/report/pages';
import { forRender, isMeasuredFix, MEASURED_LABEL, PERCEPTION_SMALL_SAMPLE, perceptionSmallSample } from '@/lib/report/render-ready';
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
/** Brands not placed on the map, grouped by the same reason. */
function unplacedGroups(unplaced: { name: string; reason: string }[]): { names: string[]; reason: string }[] {
  const out: { names: string[]; reason: string }[] = [];
  for (const u of unplaced) {
    const g = out.find((x) => x.reason === u.reason);
    if (g) g.names.push(u.name);
    else out.push({ names: [u.name], reason: u.reason });
  }
  return out;
}

/** "Direct", "Indirect", "Direct and indirect", or "" when no relation is stored. */
function relationsText(rel: (string | undefined)[]): string {
  const kinds = [...new Set(rel.filter(Boolean))];
  if (kinds.length === 0) return '';
  if (kinds.length > 1) return 'Direct and indirect rivals';
  return `${kinds[0] === 'direct' ? 'Direct' : 'Indirect'} ${rel.length === 1 ? 'rival' : 'rivals'}`;
}

export function buildReportPages(stored: Report, reportUrl?: string): { pages: ReactNode[]; appendix: AppendixItem[] } {
  // The stored report with the readings worked out at render time (measured fixes, small-sample confidence).
  const report = forRender(stored);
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
          <span className="cvlab">Gemini {own ? `${own.pct}%` : 'n/a'}</span>
        </i>
        <i>
          <span className="cvlab">
            {voiceWords(report).Who} {metricText(report.perception.metric)} (higher is better) · Site gap {metricText(report.contentGap.metric)} (higher is worse)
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
            <b>{own ? `${own.pct}%` : 'n/a'}</b>share of voice in Gemini answers
          </span>
          <span>
            <b>{metricText(report.perception.metric)}</b>perception{perceptionSmallSample(report) ? ', small sample' : ''}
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
    const top3 = fixes.slice(0, 3);
    const voices = voiceGap(report.perception.detail);
    const gapIds = voices ? [...voices.customerIds.slice(0, 1), ...voices.publicationIds.slice(0, 1)] : [];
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
          ))}
          {/* A strong disagreement between publications and customers is said on the summary (Adyasha Chakra, 26 Dec 2026). */}
          {voiceGapLine(report) ? (
            <span>
              {' '}
              {voiceGapLine(report)}
              {gapIds.length ? <Fn ns={pc.many(gapIds, 2)} /> : null}
            </span>
          ) : null}{' '}
          <span className="g">{parts.at(-1)?.text}</span>
        </p>
        <div className="g3">
          <Sbox cap="Gemini share of voice" n={own ? `${own.pct}%` : 'n/a'} sub={`of ${sov.total} brand mentions`} zero={own?.mentions === 0} />
          <Sbox cap="Perception" n={per === null ? 'n/a' : String(per)} sub={report.perception.metric.status === 'scored' ? `of 100, ${report.perception.metric.confidence} confidence${perceptionSmallSample(report) ? ', small sample' : ''}` : 'insufficient data'} />
          <Sbox cap="Content gap" n={gap === null ? 'n/a' : String(gap)} sub={`severity, ${HIGHER_WORSE}; ${d.rows.length} buyer questions`} />
        </div>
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
    // The situation is named only when there is one; "named first in 5, for X" used to name the first of five.
    const firstFor = ownFirst.length === 1 ? (ownFirst[0].specific ? ownFirst[0].question : ownFirst[0].intent) : undefined;
    // One row for AI visibility: how often Gemini named the brand and how often first (the separate "category demand"
    // row repeated the same count, Adyasha Chakra, 17 Dec 2026).
    const firstPart = v.appearances === 0 ? '' : `; named first in ${ownFirst.length}${firstFor ? `, for "${firstFor}"` : ''}${namedOnlyInBrandSpecific(report) ? '; all in brand-specific questions, none in the generic ones' : ''}`;
    const rows: [string, string, string][] = [
      ['AI visibility', vis === null ? 'Not scored in this audit' : `Named in ${v.appearances} of ${v.counted} counted questions${firstPart}`, 'Live, Gemini only'],
      [voiceWords(report).Who, per === null ? 'Too few opinions for a score' : `${per} perception${perceptionSmallSample(report) ? ' (small sample)' : ''}; ${shownThemes(report).praise.length ? `praise for ${shownThemes(report).praise.slice(0, 3).map((p) => lc(p.label)).join(', ')}` : 'no praise theme met the two-source rule'}`, 'Live'],
      ['Proof', `${proofLine(report)}${t.discussions === 0 ? ' No Reddit threads found.' : ''}`, 'Live'],
      ['Product pages', d.rows.length ? `${d.missing} of ${d.rows.length} buyer questions unanswered; content gap ${gap === null ? 'n/a' : gap}, ${HIGHER_WORSE}` : 'Site not checked', 'Live'],
      ['Rivals', competitiveHeadline(report), 'Live'],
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
        note={`${sov.total} mentions across ${sov.counted} counted Gemini answers. A mention is a brand Gemini recommends in an answer; brands it names without recommending, including any it warns against, are not counted${v.excluded ? `; ${v.excluded} question${v.excluded === 1 ? '' : 's'} excluded as outside the brand's range` : ''}. ${report.visibility.metric.status === 'scored' ? `Visibility ${report.visibility.metric.score}, ${report.visibility.metric.confidence} confidence.` : ''}${splitSentence(report) ? ` ${splitSentence(report)} ${NOT_COMPARABLE}` : ''}`}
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
              <th>Answers recommending it</th>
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
                  {e.label}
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
        note={`${perceptionSmallSample(report) ? `Small sample: under ${PERCEPTION_SMALL_SAMPLE} counted opinions, so confidence is low. ` : ''}${o.counted} opinions counted; voices: ${by.customer} customer, ${by.creator} creator, ${by.publication} publication. The opinions read about the brand are ${tallyText(read)}. A theme is shown only when it rests on at least two independent sources (a separate author or site; a video and its comments are one source).`}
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
              <td>Asks Gemini an everyday question</td>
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
                {nOf(t.reviews, 'review')}, {nOf(t.videos, 'video')}, {nOf(t.discussions, 'Reddit thread')} read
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
                {nOf(t.reviews, 'review')}, {nOf(t.videos, 'video')}, {nOf(t.comments, 'comment')} read{t.sponsored ? `; ${nOf(t.sponsored, 'sponsored or affiliate item')} flagged` : ''}
              </td>
            </tr>
            <tr>
              <td>Community</td>
              <td>{t.discussions ? `Reddit: ${nOf(t.discussions, 'thread excerpt')} read` : 'Reddit: 0 threads. Unavailable, not negative'}</td>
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
    const showWhy = new Set(shown.map((g) => g.why)).size > 1;
    const showRival = shown.some((g) => g.rival);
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
        {/* A column is shown only when it tells rows apart (Adyasha Chakra, 18 Dec 2026): one repeated reason, or a
            column of dashes, adds nothing. */}
        <table className="t">
          <thead>
            <tr>
              <th>Buyer question</th>
              {showWhy ? <th>Why shoppers ask</th> : null}
              {showRival ? <th>Named first instead</th> : null}
              <th>On the site</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((g) => (
              <tr key={g.item.id} className={g.state === 'missing' ? 'me' : g.state === 'uncertain' ? 'hatch' : ''}>
                <td>{g.item.text}</td>
                {showWhy ? <td>{g.why}</td> : null}
                {showRival ? <td>{g.rival ?? (g.item.source === 'customer_concern' ? 'n/a' : '–')}</td> : null}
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
    const rowOf = (name: string) => report.competitors.rows.find((r) => lc(r.name) === lc(name));
    const sampleOf = (name: string): number | null => rowOf(name)?.sentimentSample ?? null;
    const comp = report.competitors;
    const sisterList = sisterBrandsShown(report);
    const sisters = sisterList.length ? ` Sister brands${comp.parentCompany ? ` under ${comp.parentCompany}` : ''}, not rivals: ${listWords(sisterList)}.` : '';
    const notChosen = comp.notChosen?.length ? ` ${comp.notChosen.length} other brand${comp.notChosen.length === 1 ? '' : 's'} Gemini named ${comp.notChosen.length === 1 ? 'is' : 'are'} not compared; the reasons are in the appendix.` : '';
    pages.push(
      <Page n={8} report={report} cites={c} pc={pc} key="p9" note={`Two separate scores per brand, never combined. ${comp.sentimentBasis === 'review_pages' ? `Sentiment here comes from one review search per brand, ${report.brand} included, so it compares like with like; ${report.brand}'s full score is on page 6.` : sentimentComparable(report) ? 'Rival sentiment rests on smaller samples.' : `${report.brand}'s sentiment also reads YouTube and discussions, rivals' one review search each, so liking is not ranked.`} Under ${SMALL_SAMPLE} opinions is marked small sample. Scores within 5 points are called similar.${sisters}${notChosen}`}>
        <p className="k">Competitive landscape</p>
        <h2>{competitiveHeadline(report)}</h2>
        <PerceptualMap report={report} page />
        <table className="t">
          <thead>
            <tr>
              <th>Brand</th>
              <th>Gemini visibility</th>
              <th>Sentiment (opinions)</th>
              <th>Owns</th>
              <th>Reading</th>
            </tr>
          </thead>
          <tbody>
            {map.points.map((p) => (
              <tr key={p.name} className={p.audited ? 'me' : ''}>
                <td>
                  {p.name}
                  {!p.audited && isSisterRival(report, p.name) ? <span className="g fixfor">Sister brand: same parent company as {report.brand}</span> : null}
                  {/* The relation only; why each rival was compared is listed in the appendix, so the table stays on the
                      sheet (the Aesop acceptance audit's page 9 ran into the footer, 25 Dec 2026). */}
                  {!p.audited && rowOf(p.name)?.relation ? <span className="g fixfor">{rowOf(p.name)!.relation === 'direct' ? 'Direct rival' : 'Indirect rival'}</span> : null}
                </td>
                <td>{p.visibility}</td>
                <td>
                  {p.sentiment}
                  {sampleOf(p.name) !== null ? ` (${sampleOf(p.name)})` : ''}
                  {!p.audited && sampleOf(p.name) === null ? <span className="g fixfor">sample not stored</span> : (!p.audited || comp.sentimentBasis === 'review_pages') && sampleOf(p.name) !== null && (sampleOf(p.name) as number) < SMALL_SAMPLE ? <span className="g fixfor">small sample</span> : null}
                </td>
                <td>{(ownsMap.get(lc(p.name)) ?? []).join(', ') || '–'}</td>
                <td>{mapReading(p.visibility, p.sentiment)}</td>
              </tr>
            ))}
            {/* Brands not placed share one row per reason, so the table stays on the sheet (the Aesop acceptance audit's
                two "Not searched" rows ran into the footer, 25 Dec 2026). Why each was chosen is in the appendix. */}
            {unplacedGroups(map.unplaced).map((g) => (
              <tr key={g.names.join()} className="hatch">
                <td>
                  {listWords(g.names)}
                  <span className="g fixfor">{relationsText(g.names.map((n) => rowOf(n)?.relation))}</span>
                </td>
                <td colSpan={4}>{/^not (placed|searched)/i.test(g.reason) ? g.reason : `Not placed: ${g.reason}`}</td>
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
    const diag = report.visibilityDiagnosis;
    type Card = { title: string; tag: string; body: string; ns: number[]; hyp?: boolean; reasons?: { text: string; ns: number[] }[] };
    const cards: Card[] = [
      // A disagreement is a reading of the evidence, not a finding: labelled and styled as a hypothesis to test.
      ...report.disconnect.disagreements.map((x) => ({
        title: x.title,
        // Sources counted under the one rule (a video and its comments are one source), and said when it is one.
        tag: `${x.kind === 'risk' ? 'Risk' : x.kind === 'opportunity' ? 'Opportunity' : 'Disagreement'}, a hypothesis to test${sourceTally(x.audienceEvidenceIds, report.evidence).sources === 1 ? ', from one source' : ''}`,
        body: x.implication,
        ns: pc.many([...x.audienceEvidenceIds, ...x.geminiEvidenceIds], 2),
        hyp: true,
      })),
      // Format 12: the visibility diagnosis takes the place of the observed-pattern cards. Each reason is a hypothesis.
      ...(diag && diag.reasons.length > 0
        ? [
            {
              title: '',
              tag: 'Why Gemini may not name it (hypothesis)',
              body: '',
              ns: [],
              hyp: true,
              // At most 3 reasons fit the sheet; any further reason is listed in the appendix.
              reasons: [
                ...diag.reasons.slice(0, 3).map((r) => ({ text: reasonText(report, r), ns: pc.many(r.evidenceIds, 2) })),
                ...(diag.reasons.length > 3 ? [{ text: `${diag.reasons.length - 3} more possible reason${diag.reasons.length - 3 === 1 ? ' is' : 's are'} listed in the evidence appendix.`, ns: [] as number[] }] : []),
              ],
            },
          ]
        : report.betweenTheLines
            .filter((x) => x.status === 'observed')
            .map((x) => ({
              // Stated as a complete finding from the measured values, never as the check's question.
              title: restateCounts(patternStatement(report, x), report, x.evidence.map((e) => e.id)),
              tag: x.strength === 'tentative' ? 'Possible pattern, limited evidence' : 'Observed pattern',
              body: x.whyItMatters ?? x.implication ?? '',
              ns: pc.many(x.evidence.map((e) => e.id), 2),
            }))),
    ];
    // The diagnosis card is always kept when there is one; disagreements fill the other places.
    const diagCard = cards.find((x) => x.reasons);
    const shown = diagCard ? [...cards.filter((x) => !x.reasons).slice(0, 2), diagCard] : cards.slice(0, 3);
    const head = bp?.knownFor?.length ? `Known for ${lc(bp.knownFor.slice(0, 2).join(' and '))}` : 'Where people and Gemini part ways';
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
        {shown.map((x) => (
          <div className={`sbox${x.hyp ? ' hyp' : ''}`} key={x.title || x.tag}>
            <span className="k">{x.tag}</span>
            {x.title ? (
              <h3>
                {x.title}
                <Fn ns={x.ns} />
              </h3>
            ) : null}
            {x.body ? <p>{x.body}</p> : null}
            {x.reasons ? (
              <ul className="cl">
                {x.reasons.map((r) => (
                  <li key={r.text}>
                    {r.text}
                    <Fn ns={r.ns} />
                  </li>
                ))}
              </ul>
            ) : null}
            {/* Shown only when no reason already states the list check. */}
            {x.reasons && listCheckLine(report) ? <p className="g">{listCheckLine(report)}</p> : null}
          </div>
        ))}
      </Page>,
    );
  }

  /* 11 Recommendations and plan */
  {
    const pc = new PageCites(c);
    const main = fixes.slice(0, 3);
    // Format 12 fixes carry where, what to track and the next audit's check. To keep the page on one sheet, the week is
    // then shown beside each fix instead of in a second table that repeats every action.
    const fielded = main.some((f) => f.where || f.metric || f.nextAuditCheck);
    const uncovered = findingsWithoutFix(report);
    const reasons = noFixReasons(report);
    pages.push(
      <Page
        n={10}
        report={report}
        cites={c}
        pc={pc}
        key="p11"
        note={`Suggested order from priority and effort, one fix a week; not a confirmed plan. Dependencies are not recorded in this audit.${fixes.length > main.length ? ` ${fixes.length - main.length} more fix${fixes.length - main.length === 1 ? '' : 'es'} in the appendix.` : ''}`}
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
                {main.map((f, i) => (
                  <tr key={f.action}>
                    <td style={{ width: '27%' }}>
                      <b>{f.action}</b>
                      {isMeasuredFix(f) ? <span className="g fixfor">{MEASURED_LABEL}</span> : null}
                      <span className="g fixfor">Answers: {answersOf(report, f).map(findingWord).join(', ') || 'no headline finding'}</span>
                      {f.where ? <span className="g fixfor">Where: {f.where}</span> : null}
                    </td>
                    <td>
                      {f.why}
                      <Fn ns={pc.many(fixEvidence(report, f), 2)} />
                      <span className="g fixfor">Rests on {restsOn(report, f)}</span>
                      {f.metric || f.nextAuditCheck ? (
                        <span className="g fixfor">
                          {f.metric ? `Track: ${f.metric}. ` : ''}
                          {f.nextAuditCheck ? `Next audit: ${f.nextAuditCheck}` : ''}
                        </span>
                      ) : null}
                    </td>
                    <td style={{ width: '10%' }}>
                      {f.effort}
                      {fielded ? <span className="g fixfor">Week {i + 1}</span> : null}
                    </td>
                    <td style={{ width: '27%' }}>{f.expectedImpact}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {fielded ? (
              <p>Then, once the fixes are live, run a new audit and compare the three scores with these.</p>
            ) : (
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
            )}
          </>
        ) : (
          <p>{report.fixesNote ?? 'No recommendation could be tied to evidence in this audit.'}</p>
        )}
        {reasons
          ? reasons.map((r) => (
              <div className="nofix" key={r.findings.join()}>
                <p>{r.text}</p>
                {r.hypotheses ? (
                  <ul className="cl">
                    {r.hypotheses.map((h) => (
                      <li key={h.text}>
                        {h.text}
                        <Fn ns={pc.many(h.evidenceIds, 2)} />
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ))
          : uncovered.length > 0 ? (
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
    const kinds = [...questionKinds(report).values()];
    const specific = kinds.filter((k) => k === 'brand_specific').length;
    const market = report.questionPlan?.market;
    const rows: [string, string][] = [
      ['Model', `${m.model} through the Gemini API, one run per question`],
      ...(market ? ([['Market', `Market assumed: ${market}; Gemini is asked without a location`]] as [string, string][]) : []),
      ['Questions', `${m.questions.planned} unbranded${specific ? ` (${kinds.length - specific} generic, ${specific} brand-specific)` : ''}, ${m.questions.counted} counted, ${m.questions.excluded} excluded`],
      ['Opinions', `Reddit ${s.discussions} excerpt${s.discussions === 1 ? '' : 's'}; ${s.reviews} review${s.reviews === 1 ? '' : 's'}; YouTube ${s.videos} video${s.videos === 1 ? '' : 's'}, ${s.comments} comment${s.comments === 1 ? '' : 's'}. A theme needs 2 or more independent sources`],
      ['Site', `${m.sitePages} pages found through search, not a full crawl`],
      ['Requests', `${m.geminiRequests} Gemini requests, ${m.tavilyCreditsUsed} search credits`],
      // How each score is calculated, in plain words (lib/scoring). Three separate scores, never combined.
      ['Visibility', HOW_CALCULATED.visibility],
      ['Perception', HOW_CALCULATED.perception],
      ['Content gap', HOW_CALCULATED.contentGap],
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
          {/* The market has its own row above, so its limitation line is not repeated here. */}
          {m.limitations.filter((l) => !(report.questionPlan?.market && /^(Market assumed|The market is assumed)/.test(l))).slice(0, report.questionPlan?.market ? 3 : 4).map((l) => (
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
  const moreReasons = report.visibilityDiagnosis?.reasons.slice(3) ?? [];
  if (moreReasons.length > 0) {
    appendix.push({ key: 'h-diag', heading: true, node: <p className="k">Why Gemini may not name it (hypothesis), continued from page 10</p> });
    for (const r of moreReasons) appendix.push({ key: `diag-${r.id}`, node: <p className="apx-line">{reasonText(report, r)}</p> });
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
              Hypothesis: {f.expectedImpact} Order {i + 1} of {fixes.length}, {f.effort.toLowerCase()} effort. Answers: {answersOf(report, f).map(findingWord).join(', ') || 'no headline finding'}. Rests on: {restsOn(report, f)}.
            </p>
            {f.where || f.metric || f.nextAuditCheck ? (
              <p className="g">
                {f.where ? `Where: ${f.where}. ` : ''}
                {f.metric ? `Track: ${f.metric}. ` : ''}
                {f.nextAuditCheck ? `Next audit: ${f.nextAuditCheck}` : ''}
              </p>
            ) : null}
          </div>
        ),
      });
    });
    if (report.fixesNote) appendix.push({ key: 'f-note', node: <p className="g">{report.fixesNote}</p> });
  }
  if (report.claims.length > 0 && /appendix/.test(proofLine(report))) {
    // Page 3 names the checked statements when they fit; when they do not, it points here.
    appendix.push({ key: 'h-claims', heading: true, node: <p className="k">Gemini&apos;s statements, checked</p> });
    for (const x of report.claims) {
      appendix.push({
        key: `k-${x.id}`,
        node: (
          <p className="apx-line">
            {statementPhrase(report, x)}: {x.verdict === 'supported' ? 'supported' : x.verdict === 'contradicted' ? 'contradicted' : 'could not be checked'}
          </p>
        ),
      });
    }
  }
  const comp = report.competitors;
  // Why each rival was compared (page 9 shows only whether it is a direct or indirect rival).
  const unplacedWhy = comp.rows.filter((r) => !r.isAuditedBrand && r.relation);
  if (unplacedWhy.length) {
    appendix.push({ key: 'h-unplaced', heading: true, node: <p className="k">Why each rival was compared</p> });
    for (const r of unplacedWhy) appendix.push({ key: `up-${r!.name}`, node: <p className="apx-line">{r!.name}: {r!.relation === 'direct' ? 'direct' : 'indirect'} rival{r!.reason ? `. ${rivalReason(r!.reason, report, r!.name)}` : ''}</p> });
  }
  if (comp.notChosen?.length) {
    appendix.push({ key: 'h-notchosen', heading: true, node: <p className="k">Brands Gemini named that were not compared</p> });
    for (const x of comp.notChosen) appendix.push({ key: `nc-${x.name}`, node: <p className="apx-line">{x.name}: {x.reason}</p> });
  }
  const plan = report.questionPlan;
  if (plan?.notAsked.length) {
    appendix.push({ key: 'h-notasked', heading: true, node: <p className="k">Not asked</p> });
    plan.notAsked.forEach((x, i) => appendix.push({ key: `na-${i}`, node: <p className="apx-line">&ldquo;{x.text}&rdquo;: {sentenceCase(x.reason)}</p> }));
  }
  if (plan?.rejected.length) {
    appendix.push({ key: 'h-rejected', heading: true, node: <p className="k">Proposed but not used</p> });
    plan.rejected.forEach((x, i) =>
      appendix.push({
        key: `rj-${i}`,
        node: (
          <p className="apx-line">
            &ldquo;{x.text}&rdquo;: {rejectedReason(x.reason)}
          </p>
        ),
      }),
    );
  }
  if (answers.length > 0) {
    const kinds = questionKinds(report);
    appendix.push({ key: 'h-answers', heading: true, node: <p className="k">Gemini&apos;s answers, as saved</p> });
    for (const a of answers) {
      const kind = a.kind ?? kinds.get(a.questionId);
      appendix.push({
        key: `a-${a.id}`,
        node: (
          <div className="apx-ans">
            <b>
              {a.id}. {a.question}
            </b>
            {kind ? <p className="g">{KIND_LABEL[kind]} question{a.reason ? `. Why asked: ${a.reason}` : ''}</p> : null}
            <p>{a.answer}</p>
          </div>
        ),
      });
    }
  }

  return { pages, appendix };
}

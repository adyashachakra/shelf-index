import type { ReactNode } from 'react';
import { discoverability, entryPoints } from '@/lib/report/visuals';
import type { Report } from '@/lib/types';
import { AiVisibility } from './AiVisibility';
import { AudiencePerception } from './AudiencePerception';
import { BetweenTheLines } from './BetweenTheLines';
import { CompetitorComparison } from './CompetitorComparison';
import { ContentGaps } from './ContentGaps';
import { Disconnect } from './Disconnect';
import { FixList } from './FixList';
import { EvidenceRefs, formatDateTime, MetricValue } from './parts';
import { ScoreCards } from './ScoreCards';
import { SourcesAndMethod } from './SourcesAndMethod';
import { OpinionCircles, PerceptualMap, ShareOfVoice } from './visuals';

export const PRINT_PAGES = [
  'Executive summary',
  'Brand at a glance',
  'AI visibility and share of voice',
  'Category entry points',
  'Voice of the buyer',
  'Trust and the decision journey',
  'Product discoverability',
  'Competitive landscape',
  'Positioning and opportunities',
  'Recommendations and plan',
  'Method, limits and what is next',
] as const;

function Page({ n, title, report, children }: { n: number; title: string; report: Report; children: ReactNode }) {
  return (
    <section className="pp" aria-label={`Page ${n}: ${title}`}>
      <header className="pp-h">
        <span>
          Shelf Index · {report.brand} · {report.category.label}
        </span>
        <span>
          {String(n).padStart(2, '0')} / 12
        </span>
      </header>
      <h2 className="pp-t">{title}</h2>
      <div className="pp-b">{children}</div>
      {report.illustrative ? <p className="pp-ill">Illustrative example. Every brand, quote and number in this report is invented.</p> : null}
    </section>
  );
}

/**
 * The 12-page report for PDF: a grainy pink-orange cover and light inner pages, built from the same
 * saved report and the same components as the screen version, so the content, evidence links and
 * source attribution are the report's own. Long pages continue onto the next sheet rather than clip.
 */
export function PrintReport({ report }: { report: Report }) {
  const d = discoverability(report);
  const eps = entryPoints(report);
  const scores = [
    { name: 'Gemini API recommendation visibility', metric: report.visibility.metric, note: 'Higher is better' },
    { name: 'Audience perception', metric: report.perception.metric, note: 'Higher is better' },
    { name: 'Content gap severity', metric: report.contentGap.metric, note: 'Higher is worse' },
  ];
  return (
    <div className="si-print">
      <section className="pp cover" aria-label="Cover">
        <p className="cv-k">Brand audit</p>
        <h1 className="cv-t">{report.brand}</h1>
        <p className="cv-s">
          {report.category.label}
          <br />
          {formatDateTime(report.createdAt)}
        </p>
        <div className="cv-n">
          {scores.map((s) => (
            <div key={s.name}>
              <MetricValue metric={s.metric} size="lg" />
              <span>{s.name}</span>
            </div>
          ))}
        </div>
        <p className="cv-f">
          Shelf Index. Three separate single-audit estimates, never combined.
          {report.illustrative ? ' Illustrative example: not a real audit.' : ''}
        </p>
      </section>

      <Page n={2} title={PRINT_PAGES[0]} report={report}>
        {report.disconnect.status === 'assessed' && report.disconnect.headline ? <p className="pp-lead">{report.disconnect.headline}</p> : null}
        <div className="pp-scores">
          {scores.map((s) => (
            <div key={s.name}>
              <span className="pp-cap">{s.name}</span>
              <MetricValue metric={s.metric} size="lg" />
              <span className="pp-cap">{s.metric.status === 'scored' ? `${s.note}. ${s.metric.confidence} confidence.` : s.metric.reason}</span>
            </div>
          ))}
        </div>
        <p>
          {report.overallConfidence.status === 'stated'
            ? `Overall confidence: ${report.overallConfidence.level}, limited by ${report.overallConfidence.limitedBy}. These are three separate measurements, not averaged into one score.`
            : report.overallConfidence.reason}
        </p>
        {report.fixes.length > 0 ? (
          <>
            <h3>What to do first</h3>
            <ol className="pp-list">
              {report.fixes.slice(0, 3).map((f) => (
                <li key={f.action}>
                  {f.action} <span className="pp-cap">Priority {f.priority} of 5, {f.effort.toLowerCase()} effort.</span>
                </li>
              ))}
            </ol>
          </>
        ) : null}
      </Page>

      <Page n={3} title={PRINT_PAGES[1]} report={report}>
        <ScoreCards report={report} />
      </Page>

      <Page n={4} title={PRINT_PAGES[2]} report={report}>
        <ShareOfVoice report={report} />
        <AiVisibility report={report} />
      </Page>

      <Page n={5} title={PRINT_PAGES[3]} report={report}>
        <p>The buying situations behind each counted question, and the brand Gemini named first in each. Read from the saved answers.</p>
        {eps.length === 0 ? (
          <p>No question was counted in this audit.</p>
        ) : (
          <table className="pp-table">
            <thead>
              <tr>
                <th>Buying situation</th>
                <th>Shopper question</th>
                <th>Named first</th>
              </tr>
            </thead>
            <tbody>
              {eps.map((e) => (
                <tr key={e.question} className={e.audited ? 'me' : ''}>
                  <td>{e.intent}</td>
                  <td>{e.question}</td>
                  <td>{e.first ?? 'No brand named'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Page>

      <Page n={6} title={PRINT_PAGES[4]} report={report}>
        <OpinionCircles report={report} />
        <AudiencePerception report={report} />
      </Page>

      <Page n={7} title={PRINT_PAGES[5]} report={report}>
        <h3>Concerns customers raise</h3>
        {report.perception.concerns.length === 0 ? (
          <p>No concern met the evidence rule in this audit.</p>
        ) : (
          <ul className="pp-list">
            {report.perception.concerns.map((c) => (
              <li key={c.id}>
                {c.label}
                <EvidenceRefs ids={c.evidenceIds} report={report} label="Sources" />
              </li>
            ))}
          </ul>
        )}
        <BetweenTheLines report={report} />
      </Page>

      <Page n={8} title={PRINT_PAGES[6]} report={report}>
        <p>
          {d.missing} of {d.rows.length} buyer questions were not found in the {report.contentGap.detail.pagesRead} pages read; {d.answered} were answered and {d.partial} touched on.
        </p>
        <ContentGaps report={report} />
      </Page>

      <Page n={9} title={PRINT_PAGES[7]} report={report}>
        <PerceptualMap report={report} />
        <CompetitorComparison report={report} />
      </Page>

      <Page n={10} title={PRINT_PAGES[8]} report={report}>
        {report.brandProfile ? (
          <>
            <h3>How Gemini describes {report.brand}</h3>
            <p>{report.brandProfile.description}</p>
            {report.brandProfile.knownFor.length > 0 ? <p>Known for: {report.brandProfile.knownFor.join('; ')}</p> : null}
          </>
        ) : null}
        <Disconnect report={report} />
      </Page>

      <Page n={11} title={PRINT_PAGES[9]} report={report}>
        <FixList report={report} />
      </Page>

      <Page n={12} title={PRINT_PAGES[10]} report={report}>
        <SourcesAndMethod report={report} />
        <h3>Planned lenses, not part of this audit</h3>
        <ul className="pp-list">
          <li>Search and SEO checks for the pages AI tools read.</li>
          <li>History: comparing this audit with later ones.</li>
          <li>Other AI assistants. This audit measures the Gemini API only.</li>
        </ul>
      </Page>
    </div>
  );
}

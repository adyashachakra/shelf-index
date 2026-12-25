import { evidenceClass } from '@/lib/evidence/relevance';
import { VARIANCE_DISCLOSURE } from '@/lib/report/disclosures';
import { HOW_CALCULATED, marketLine, NOT_COMPARABLE, opinionSources, restateCounts, splitSentence } from '@/lib/report/pages';
import { tallyText } from '@/lib/report/sources';
import type { Metric, Report } from '@/lib/types';
import { ConfidenceTag, MetricValue } from './parts';

/**
 * Older stored reasons also say how many threads, pages or videos the opinions were "drawn from", counted under the
 * old rule. The card already states the count under the one independent-source rule, so the old count is dropped
 * rather than shown beside a different number.
 */
function withoutOldSourceCount(text: string): string {
  return text.replace(/,? drawn from \d+ threads, pages or videos(?: on \d+ websites?)?/i, '');
}

function ScoreTag({ name, metric, reading, basis, footnote, note, how, split }: { name: string; metric: Metric; reading: string; basis: string; footnote: string; note?: string; how: string; split?: string | null }) {
  const scored = metric.status === 'scored';
  return (
    <div className={`si-score-panel ${scored ? '' : 'no-data'}`}>
      <h3 className="si-cap-h md:min-h-[2.6rem]">{name}</h3>
      <div className="mt-4 flex min-h-[5.5rem] items-end">
        <MetricValue metric={metric} size="lg" />
        {scored ? <span className="ui mb-2 ml-2 text-ink-faint">/ 100</span> : null}
      </div>
      {scored ? <p className="ui mt-1 text-[0.82rem] font-semibold text-ink-soft">Single-audit estimate</p> : null}
      <p className="ui mt-3 text-[0.9rem] text-ink-soft">{footnote}</p>
      <div className="mt-4">
        {metric.status === 'scored' ? <ConfidenceTag level={metric.confidence} /> : null}
        {metric.status === 'scored' ? <p className="ui mt-2 text-[0.88rem] font-semibold">{basis}</p> : null}
        <p className="mt-2 text-[0.95rem]">{metric.status === 'scored' ? reading : restateCounts(metric.reason, null)}</p>
        {metric.status === 'scored' ? <p className="ui mt-2 text-[0.85rem] text-ink-faint">{withoutOldSourceCount(restateCounts(metric.confidenceReason, null))}</p> : null}
        {metric.status === 'scored' && split ? (
          <p className="ui mt-2 text-[0.88rem]" data-testid="visibility-split">
            <span className="font-semibold">{split}</span> {NOT_COMPARABLE}
          </p>
        ) : null}
        <p className="ui mt-2 text-[0.85rem] text-ink-soft" data-testid="how-calculated">
          <span className="font-semibold text-ink">How it is calculated: </span>
          {how}
        </p>
        {note ? <p className="ui mt-2 text-[0.85rem] text-ink-soft" data-testid="score-note">{note}</p> : null}
      </div>
    </div>
  );
}

function assessedItems(checklist: Report['contentGap']['detail']['checklist']): number {
  return checklist.filter((item) => evidenceClass(item) !== 'uncertain').length;
}

function contentGapBasis(checklist: Report['contentGap']['detail']['checklist'], pagesRead: number): string {
  const assessed = assessedItems(checklist);
  const pages = `${pagesRead} page${pagesRead === 1 ? '' : 's'} read`;
  return assessed === checklist.length
    ? `Based on ${checklist.length} checklist item${checklist.length === 1 ? '' : 's'} and ${pages}.`
    : `Based on ${assessed} of ${checklist.length} checklist items (the rest could not be assessed) and ${pages}.`;
}

function contentGapReading(checklist: Report['contentGap']['detail']['checklist'], domain: string | null, pagesRead: number): string {
  const classes = checklist.map((item) => evidenceClass(item));
  const leftOut = classes.filter((c) => c === 'uncertain').length;
  const assessed = checklist.length - leftOut;
  const notAddressed = classes.filter((c) => c === 'not_addressed').length;
  const where = `in the ${pagesRead} page${pagesRead === 1 ? '' : 's'} read from ${domain ?? 'the site'}`;
  const base = `${notAddressed} of ${assessed} assessed checklist items were not found ${where}`;
  return leftOut > 0 ? `${base}. ${leftOut} more could not be assessed and ${leftOut === 1 ? 'is' : 'are'} left out of the score.` : `${base}.`;
}

export function ScoreCards({ report }: { report: Report }) {
  const v = report.visibility.detail;
  const p = report.perception.detail;
  const g = report.contentGap.detail;
  return (
    <div>
      <div className="si-score-grid">
        <ScoreTag
          name="Gemini API recommendation visibility"
          metric={report.visibility.metric}
          footnote="Higher means Gemini recommends the brand more often and earlier."
          basis={`Based on ${v.counted} counted question${v.counted === 1 ? '' : 's'}${v.excluded > 0 ? `, ${v.excluded} left out` : ''}${v.failed > 0 ? `, ${v.failed} without an answer` : ''}.`}
          reading={`Named in ${v.appearances} of ${v.counted} counted answers${v.averagePosition !== null ? `, at average position ${v.averagePosition} when recommended` : ''}.`}
          note={marketLine(report)}
          how={HOW_CALCULATED.visibility}
          split={splitSentence(report)}
        />
        <ScoreTag
          name="Audience perception"
          metric={report.perception.metric}
          footnote="Higher means more positive sentiment in what people say."
          basis={`Based on ${p.raw.counted} counted opinion${p.raw.counted === 1 ? '' : 's'} on ${p.uniqueDomains.length} website${p.uniqueDomains.length === 1 ? '' : 's'}. The opinions read about the brand are ${tallyText(opinionSources(report))}.`}
          reading={`${p.raw.counted} counted opinions: ${p.raw.positive} positive, ${p.raw.mixed} mixed and ${p.raw.negative} negative.`}
          how={HOW_CALCULATED.perception}
        />
        <ScoreTag
          name="Content gap severity (higher = worse)"
          metric={report.contentGap.metric}
          footnote="Higher = worse: more of the buyer questions go unanswered on the brand's own pages."
          basis={contentGapBasis(g.checklist, g.pagesRead)}
          reading={contentGapReading(g.checklist, g.domain, g.pagesRead)}
          how={HOW_CALCULATED.contentGap}
        />
      </div>
      <p className="ui mt-4 text-[0.92rem] text-ink-soft">
        {report.overallConfidence.status === 'stated'
          ? `Overall confidence: ${report.overallConfidence.level}, limited by ${report.overallConfidence.limitedBy}. `
          : `Overall confidence: ${report.overallConfidence.reason} `}
        These are three separate measurements. They are not averaged into one score.
      </p>
      <p className="ui mt-2 max-w-3xl text-[0.92rem] text-ink-soft">
        {VARIANCE_DISCLOSURE}
      </p>
    </div>
  );
}

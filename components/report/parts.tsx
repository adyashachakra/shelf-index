import type { ReactNode } from 'react';
import { youtubeVideoLabel } from '@/lib/report/labels';
import { restateCounts, wholeOrNothing, wholeTitle } from '@/lib/report/pages';
import type { ConfidenceLevel, EvidenceItem, Metric, MetricOrSkipped, Report } from '@/lib/types';

// Small building blocks shared by the report sections.

export function Section({ id, title, intro, children }: { id: string; title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className="si-sec scroll-mt-32">
      <div className="si-sec-head si-split">
        <h2 className="si-h2">{title}</h2>
        {intro ? <p className="si-sec-intro">{intro}</p> : null}
      </div>
      <div className="si-sec-body">{children}</div>
    </section>
  );
}

const CONFIDENCE_TEXT: Record<ConfidenceLevel, string> = {
  high: 'High confidence',
  medium: 'Medium confidence',
  low: 'Low confidence',
};

const CONFIDENCE_BARS: Record<ConfidenceLevel, number> = { high: 3, medium: 2, low: 1 };

/** Three bars and the level in words. The words carry the meaning; the bars only echo it. */
export function ConfidenceTag({ level }: { level: ConfidenceLevel }) {
  return (
    <span className="si-conf">
      <span className="si-conf-bars" aria-hidden="true">
        {[1, 2, 3].map((n) => (
          <i key={n} className={n <= CONFIDENCE_BARS[level] ? 'on' : ''} />
        ))}
      </span>
      <span>{CONFIDENCE_TEXT[level]}</span>
    </span>
  );
}

/** A score, or an explicit statement that there is no score. Never a placeholder number. */
export function MetricValue({ metric, size = 'md' }: { metric: MetricOrSkipped; size?: 'md' | 'lg' }) {
  if (metric.status === 'scored') {
    return <span className={`numeral${metric.score === 0 ? ' numeral-zero' : ''} ${size === 'lg' ? 'si-score' : 'text-2xl'}`}>{metric.score}</span>;
  }
  return (
    <span className={`ui font-semibold ${size === 'lg' ? 'text-xl' : 'text-[0.95rem]'}`}>
      {metric.status === 'insufficient' ? 'Insufficient data' : metric.status === 'not_recognised' ? 'Brand not recognised in this category.' : 'Not measured'}
    </span>
  );
}

export function metricReason(metric: MetricOrSkipped): string {
  return restateCounts(metric.status === 'scored' ? metric.confidenceReason : metric.reason, null);
}

export function isScored(metric: Metric | MetricOrSkipped): metric is Extract<Metric, { status: 'scored' }> {
  return metric.status === 'scored';
}

function safeHref(url: string | undefined): string | null {
  if (!url) return null;
  return /^https?:\/\//i.test(url) ? url : null;
}

/** An outbound source link. In the illustrative example, sources are shown as plain text. */
export function SourceLink({ url, children: given, illustrative }: { url?: string; children: ReactNode; illustrative?: boolean }) {
  const href = safeHref(url);
  // A title cut short before it was saved is shown up to a complete phrase, never ending in "…".
  const children = typeof given === 'string' ? wholeTitle(given) : given;
  if (!href || illustrative) return <span className="text-ink-soft">{children}</span>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer nofollow">
      {children}
    </a>
  );
}

export function refLabel(item: EvidenceItem): string {
  if (item.kind === 'youtube_comment') return 'YouTube comment';
  if (item.kind === 'youtube_video') return wholeTitle(youtubeVideoLabel(item.title, item.channel));
  return item.domain;
}

/** The sources behind a statement, as a compact list of links. */
export function EvidenceRefs({ ids, report, label = 'Evidence' }: { ids: string[]; report: Report; label?: string }) {
  const byId = new Map(report.evidence.map((item) => [item.id, item]));
  const answerIds = new Set(report.answers.map((a) => a.id));
  const unique = [...new Set(ids)];
  if (unique.length === 0) return null;
  return (
    <p className="ui mt-2 text-[0.88rem] text-ink-soft">
      <span className="font-semibold text-ink">{label}: </span>
      {unique.map((id, index) => {
        const item = byId.get(id);
        let node: ReactNode;
        if (item) {
          node = (
            <SourceLink url={item.url} illustrative={report.illustrative}>
              {refLabel(item)}
            </SourceLink>
          );
        } else if (answerIds.has(id)) {
          node = <a href={`#answer-${id}`}>Gemini answer {id.replace('G', '')}</a>;
        } else if (id === 'GP') {
          node = <a href="#gemini-description">Gemini&apos;s description</a>;
        } else if (id === 'GS') {
          node = <a href="#signature-answer">Gemini&apos;s signature-claim answer</a>;
        } else {
          node = <span>{id}</span>;
        }
        return (
          <span key={id}>
            {index > 0 ? ', ' : ''}
            {node}
          </span>
        );
      })}
    </p>
  );
}

export function Quote({ text: given }: { text: string }) {
  // Only whole sentences: a quote an earlier step cut short loses its unfinished ending, or is not shown.
  const text = wholeOrNothing(given);
  if (!text) return null;
  return (
    <blockquote className="si-quote mt-2">
      <span className="mark">&ldquo;{text}&rdquo;</span>
    </blockquote>
  );
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  // The exact time in UTC, to the second. Used only in the method section; everywhere else a visitor sees
  // dates in their own time zone (components/site/LocalTime.tsx).
  return `${date.toLocaleString('en-US', { dateStyle: 'long', timeStyle: 'medium', timeZone: 'UTC' })} UTC`;
}

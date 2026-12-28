import type { ReactNode } from 'react';
import type { Report } from '@/lib/types';
import { listWords, opinionSources, SENTIMENT_MID, SENTIMENT_MIN, SMALL_SAMPLE } from '@/lib/report/pages';
import { tallyText } from '@/lib/report/sources';
import { opinionSplit, perceptualMap, shareOfVoice } from '@/lib/report/visuals';
import { whereToBuyLine } from '@/lib/report/pages';
import { Status } from '../site/Status';
import { EvidenceRefs } from './parts';

/** Measured in this audit, or invented for the bundled example. Always in words. */
export function DataTag({ report, note }: { report: Report; note?: string }) {
  return report.illustrative ? <Status kind="illus" note={note} /> : <Status kind="live" note={note ?? 'measured in this audit'} />;
}

export function Box({ title, tag, children, className = '' }: { title: string; tag?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={`si-box ${className}`}>
      <div className="si-bh">
        <h3>{title}</h3>
        {tag}
      </div>
      {children}
    </div>
  );
}

/* ---------------- Share of voice ---------------- */

export function ShareOfVoice({ report, compact = false }: { report: Report; compact?: boolean }) {
  const { rows, total, counted } = shareOfVoice(report);
  if (total === 0) {
    return <p className="si-empty">Gemini recommended no brands in the counted answers, so there is no share of voice to show.</p>;
  }
  const others = rows.filter((r) => !r.audited);
  const own = rows.find((r) => r.audited)!;
  const shown = compact ? others.slice(0, 5) : others.slice(0, 8);
  const rest = others.slice(shown.length);
  const restN = rest.reduce((s, r) => s + r.mentions, 0);
  return (
    <figure className="si-fig">
      <div
        className={`si-sov${compact ? ' compact' : ''}`}
        role="img"
        aria-label={`Share of brand recommendations across ${counted} counted Gemini answers: ${rows.map((r) => `${r.brand} ${r.pct}%`).join(', ')}.`}
      >
        {shown.map((r, i) => (
          <div key={r.brand} className={`si-seg s${(i % 6) + 1} grain-fine`} style={{ flexGrow: r.mentions }} title={`${r.brand}: ${r.mentions} of ${total} recommendations`}>
            <b>{r.pct}%</b>
            <span>{r.brand}</span>
          </div>
        ))}
        {restN > 0 ? (
          <div className="si-seg s5 grain-fine" style={{ flexGrow: restN }} title={`${rest.length} other brands`}>
            <b>{Math.round((restN / total) * 100)}%</b>
            <span>{rest.length} others</span>
          </div>
        ) : null}
        <div className="si-seg own" style={{ flexGrow: Math.max(own.mentions, 0.0001) }}>
          <b>{own.pct}%</b>
          <span>{own.brand}</span>
        </div>
      </div>
      {whereToBuyLine(report) ? <p className="si-key">{whereToBuyLine(report)}</p> : null}
      {compact ? null : (
        <figcaption className="si-key">
          {total} brand recommendations across {counted} counted answers. {own.brand}: {own.mentions === 0 ? 'none' : `${own.mentions} (${own.pct}%)`}. The outlined segment is the audited brand.
        </figcaption>
      )}
      {compact ? null : (
        <table className="si-mini-table">
          <caption className="sr-only">Recommendations per brand</caption>
          <thead>
            <tr>
              <th scope="col">Brand</th>
              <th scope="col">Recommended in</th>
              <th scope="col">Share</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.brand} className={r.audited ? 'me' : ''}>
                <td>{r.brand}</td>
                <td>
                  {r.mentions} of {counted} answers
                </td>
                <td>{r.pct}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </figure>
  );
}

/* ---------------- Audience: opinion units (approved prototype, "What 24 opinions say") ---------------- */

/**
 * One equal dot per opinion, in the prototype's 12-column grid: positive (pink), mixed (grey), negative (orange),
 * in that order, then neutral items as hollow dots. Neutral means neither positive nor negative: read, but not
 * counted in the score. Counts are the engine's own (raw, unweighted); the score weighs voices, the dots do not.
 */
export function OpinionUnits({ report, compact = false }: { report: Report; compact?: boolean }) {
  const s = opinionSplit(report);
  if (s.counted + s.neutral === 0) {
    return <p className="si-empty">No opinions about the brand could be counted, so there is nothing to show. This is missing data, not a neutral result.</p>;
  }
  const dots: { tone: 'pos' | 'mix' | 'neg' | 'neu'; label: string }[] = [
    ...Array.from({ length: s.positive }, () => ({ tone: 'pos' as const, label: 'positive' })),
    ...Array.from({ length: s.mixed }, () => ({ tone: 'mix' as const, label: 'mixed' })),
    ...Array.from({ length: s.negative }, () => ({ tone: 'neg' as const, label: 'negative' })),
    ...Array.from({ length: s.neutral }, () => ({ tone: 'neu' as const, label: 'neutral, not counted in the score' })),
  ];
  return (
    <figure className="si-fig">
      <div
        className={`si-ops${compact ? ' compact' : ''}`}
        role="img"
        aria-label={`${s.positive} positive, ${s.mixed} mixed, ${s.negative} negative opinions counted; ${s.neutral} neutral items read but not counted.`}
      >
        {dots.map((d, i) => (
          <i key={i} className={`si-op ${d.tone}`} title={d.label} />
        ))}
      </div>
      <p className="si-opkey">
        <span>
          <i className="kp" />
          {s.positive} positive
        </span>
        <span>
          <i className="km" />
          {s.mixed} mixed
        </span>
        <span>
          <i className="kn" />
          {s.negative} negative
        </span>
        {s.neutral > 0 ? (
          <span>
            <i className="ku" />
            {s.neutral} neutral, not counted
          </span>
        ) : null}
      </p>
      {compact ? null : (
        <figcaption className="si-key">
          {s.counted} opinions counted, one dot each; the opinions read about the brand are {tallyText(opinionSources(report))}. Mixed means both positive and negative; neutral means neither, and is
          not part of the score. The score weighs creators and publications at half, so it is not the share of pink dots.
          {report.illustrative ? ' Every figure here is from the illustrative example.' : ''}
        </figcaption>
      )}
      {!compact && (s.positiveEvidence.length > 0 || s.negativeEvidence.length > 0) ? (
        <div className="si-map-src">
          {s.positiveEvidence.length > 0 ? <EvidenceRefs ids={s.positiveEvidence.slice(0, 6)} report={report} label="Sources of praise" /> : null}
          {s.negativeEvidence.length > 0 ? <EvidenceRefs ids={s.negativeEvidence.slice(0, 6)} report={report} label="Sources of complaints" /> : null}
        </div>
      ) : null}
    </figure>
  );
}

/* ---------------- Competitors: perceptual map (approved prototype) ---------------- */

/** Prototype geometry: left = 10 + 0.8 x visibility (%), top = 92 - 1.3 x (sentiment - 40) (%), bubble = 12 + 0.8 x opinions (px). */
export function mapPosition(visibility: number, sentiment: number) {
  const s = Math.max(sentiment, SENTIMENT_MIN);
  return { left: 10 + visibility * 0.8, top: 92 - (s - SENTIMENT_MIN) * 1.3, below: sentiment < SENTIMENT_MIN };
}

export function PerceptualMap({ report, compact = false, page = false }: { report: Report; compact?: boolean; page?: boolean }) {
  const { points, unplaced } = perceptualMap(report);
  if (report.competitors.kind === 'recommended_brands') {
    return <p className="si-empty">The brand was not recognised in this category, so brands are not placed against it.</p>;
  }
  if (points.length === 0) {
    return <p className="si-empty">No brand had both a Gemini visibility score and a sentiment score, so nothing can be placed on the map.</p>;
  }
  // Rivals whose sentiment rests on few counted opinions are flagged beside the map (the audited brand has its own sample).
  // Format 13 scores the audited brand from its review pages like its rivals, so its sample can be small too.
  const small = points.filter((p) => (!p.audited || report.competitors.sentimentBasis === 'review_pages') && p.opinions < SMALL_SAMPLE).map((p) => p.name);
  // A midline label moves out of the way of a bubble it would sit on (Aesop acceptance audit, 25 Dec 2026).
  const spots = points.map((p) => mapPosition(p.visibility, p.sentiment));
  const lowX = spots.some((s) => s.left > 44 && s.left < 74 && s.top < 20);
  const rightY = spots.some((s) => s.left < 40 && Math.abs(s.top - 47) < 8);
  return (
    <figure className="si-fig">
      <div className={`pmap${page ? ' on-page' : ''}`}>
        <span className="mx" aria-hidden="true" />
        <span className="my" aria-hidden="true" />
        <span className={`mlx${lowX ? ' low' : ''}`}>Gemini visibility 50</span>
        <span className={`mly${rightY ? ' rt' : ''}`}>
          Sentiment {SENTIMENT_MID} (scale {SENTIMENT_MIN} to 100)
        </span>
        <span className="qz" style={{ left: 14, top: 12 }}>
          Higher sentiment, lower visibility
        </span>
        <span className="qz" style={{ right: 14, top: 12, textAlign: 'right' }}>
          Higher on both
        </span>
        <span className="qz" style={{ left: 14, bottom: 34 }}>
          Lower on both
        </span>
        <span className="qz" style={{ right: 14, bottom: 34, textAlign: 'right' }}>
          Higher visibility, lower sentiment
        </span>
        <span className="ax" style={{ left: 14, bottom: 10 }}>
          Named by Gemini →
        </span>
        <span className="ax" style={{ right: 14, bottom: 10 }}>
          0 to 100
        </span>
        {points.map((p) => {
          const pos = mapPosition(p.visibility, p.sentiment);
          const size = 12 + p.opinions * 0.8;
          return (
            <span
              key={p.name}
              className={`pb${p.audited ? ' me' : ''}${p.visibility > 70 ? ' lft' : ''}`}
              style={{ left: `${pos.left}%`, top: `${pos.top}%`, ['--s' as string]: `${size}px` }}
              tabIndex={compact ? -1 : 0}
              title={`${p.name}: Gemini visibility ${p.visibility}, sentiment ${p.sentiment}, ${p.opinions} opinions read`}
              aria-label={`${p.name}: Gemini visibility ${p.visibility}, sentiment ${p.sentiment}, ${p.opinions} opinions read`}
            >
              <i style={{ width: size, height: size }} />
              <span>
                {p.name}
                {pos.below ? ' (below 40)' : ''}
              </span>
            </span>
          );
        })}
      </div>
      {page ? null : (
        // Phones: the labels inside the map are hidden so they never sit on a bubble, and are given here instead.
        <p className="key pmap-legend">
          Across: named by Gemini, 0 to 100, midline at 50. Up: sentiment, scale {SENTIMENT_MIN} to 100, midline at {SENTIMENT_MID}. Top left: higher sentiment, lower visibility. Top right: higher on both. Bottom left: lower on both. Bottom right: higher visibility, lower sentiment. A brand within 5 points of a midline is close to it, not on either side.
        </p>
      )}
      <p className="key">
        Bubble size: opinions read. Midlines at Gemini visibility 50 and sentiment {SENTIMENT_MID}.
        {small.length > 0 ? ` Small sample (under ${SMALL_SAMPLE} opinions): ${listWords(small)}.` : ''}
        {unplaced.length > 0 ? ` ${unplaced.map((u) => u.name).join(', ')}: not placed, a score is missing.` : ''}
        {report.illustrative ? ' Illustrative example.' : ''}
      </p>
      {compact || page ? null : (
        <div className="si-map-src">
          {points.map((p) =>
            p.evidenceIds.length > 0 ? <EvidenceRefs key={p.name} ids={p.evidenceIds.slice(0, 5)} report={report} label={`${p.name} sources`} /> : null,
          )}
          {unplaced.map((u) => (
            <p key={u.name} className="ui mt-2 text-[0.88rem] text-ink-soft">
              <span className="font-semibold text-ink">{u.name} not placed: </span>
              {u.reason}
            </p>
          ))}
        </div>
      )}
    </figure>
  );
}

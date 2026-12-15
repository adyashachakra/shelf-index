import type { ReactNode } from 'react';
import type { Report } from '@/lib/types';
import { opinionSplit, perceptualMap, shareOfVoice } from '@/lib/report/visuals';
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

/* ---------------- Audience: opinion circles ---------------- */

export function OpinionCircles({ report, compact = false }: { report: Report; compact?: boolean }) {
  const s = opinionSplit(report);
  if (s.counted === 0) {
    return <p className="si-empty">No opinions about the brand could be counted, so there is no split to show. This is missing data, not a neutral result.</p>;
  }
  const max = Math.max(s.positive, s.neutral, s.negative, 1);
  const size = (n: number) => (n === 0 ? 0 : Math.round(Math.sqrt(n / max) * (compact ? 120 : 170)));
  const parts = [
    { key: 'pos', label: 'Positive', n: s.positive, ids: s.positiveEvidence, sub: 'praise themes' },
    { key: 'neu', label: 'Neutral', n: s.neutral, ids: [] as string[], sub: 'mixed views, counted at half' },
    { key: 'neg', label: 'Negative', n: s.negative, ids: s.negativeEvidence, sub: 'complaint themes' },
  ];
  return (
    <figure className="si-fig">
      <div className={`si-circles${compact ? ' compact' : ''}`} role="list" aria-label={`${s.counted} counted opinions from ${s.sources} sources`}>
        {parts.map((p) => (
          <div key={p.key} className={`si-circle-col c-${p.key}`} role="listitem">
            <div className="si-circle-wrap" style={{ height: compact ? 128 : 178 }}>
              {p.n > 0 ? (
                <span className={`si-circle ${p.key === 'neu' ? '' : 'grain-fine'}`} style={{ width: size(p.n), height: size(p.n) }} aria-hidden="true" />
              ) : (
                <span className="si-circle zero" aria-hidden="true" />
              )}
            </div>
            <p className="si-circle-n">{p.n}</p>
            <p className="si-circle-l">
              {p.label}
              <span> {Math.round((p.n / s.counted) * 100)}%</span>
            </p>
            {compact ? null : <p className="si-circle-sub">{p.sub}</p>}
            {!compact && p.ids.length > 0 ? <EvidenceRefs ids={p.ids.slice(0, 6)} report={report} label="Sources" /> : null}
          </div>
        ))}
      </div>
      <figcaption className="si-key">
        {s.counted} counted opinions from {s.sources} sources.
        {s.noOpinion > 0 ? ` ${s.noOpinion} more mentions held no opinion either way and are not counted.` : ''}
        {report.illustrative ? ' Every figure here is from the illustrative example.' : ''}
      </figcaption>
    </figure>
  );
}

/* ---------------- Competitors: perceptual map ---------------- */

export function PerceptualMap({ report, compact = false }: { report: Report; compact?: boolean }) {
  const { points, unplaced } = perceptualMap(report);
  if (report.competitors.kind === 'recommended_brands') {
    return <p className="si-empty">The brand was not recognised in this category, so brands are not placed against it. The recommended brands are listed below.</p>;
  }
  if (points.length === 0) {
    return <p className="si-empty">No brand had both an AI visibility score and a sentiment score, so nothing can be placed on the map.</p>;
  }
  const maxOp = Math.max(...points.map((p) => p.opinions), 1);
  return (
    <figure className="si-fig">
      <div className={`si-pmap${compact ? ' compact' : ''}`}>
        <span className="mx" aria-hidden="true" />
        <span className="my" aria-hidden="true" />
        <span className="qz tl">Liked, but unseen</span>
        <span className="qz tr">Liked and recommended</span>
        <span className="qz bl">Unseen and unloved</span>
        <span className="qz br">Seen, not loved</span>
        <span className="ax ax-x">Named by AI →</span>
        <span className="ax ax-y">Liked by people →</span>
        <ul className="si-pts" aria-label="Brands placed by AI visibility and audience sentiment">
          {points.map((p) => {
            const s = Math.round(14 + Math.sqrt(p.opinions / maxOp) * (compact ? 26 : 40));
            return (
              <li
                key={p.name}
                className={`pb${p.audited ? ' me' : ''}${p.visibility > 70 ? ' lft' : ''}`}
                style={{ left: `${4 + p.visibility * 0.92}%`, top: `${96 - p.sentiment * 0.92}%` }}
                tabIndex={0}
                aria-label={`${p.name}: AI visibility ${p.visibility}, sentiment ${p.sentiment}, ${p.opinions} opinions`}
              >
                <i style={{ width: s, height: s }} aria-hidden="true" />
                <span>{p.name}</span>
                <em role="tooltip">
                  AI visibility {p.visibility} · sentiment {p.sentiment} · {p.opinions} opinions
                </em>
              </li>
            );
          })}
        </ul>
      </div>
      <figcaption className="si-key">
        Two separate scores per brand on two axes, never combined. Right is named more by Gemini, up is liked more. Bubble size: opinions read.
        {unplaced.length > 0 ? ` Not placed: ${unplaced.map((u) => u.name).join(', ')} (a score is missing).` : ''}
      </figcaption>
      {compact ? null : (
        <div className="si-map-src">
          {points.map((p) =>
            p.evidenceIds.length > 0 ? (
              <EvidenceRefs key={p.name} ids={p.evidenceIds.slice(0, 5)} report={report} label={`${p.name} sources`} />
            ) : (
              <p key={p.name} className="ui mt-2 text-[0.88rem] text-ink-soft">
                <span className="font-semibold text-ink">{p.name}: </span>sentiment from {p.opinions} opinions; sources are listed under Sources and methodology.
              </p>
            ),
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

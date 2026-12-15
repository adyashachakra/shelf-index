export type StatusKind = 'live' | 'part' | 'plan' | 'prop' | 'illus';

const GLYPH: Record<StatusKind, string> = { live: '●', part: '◐', plan: '○', prop: '◌', illus: '▨' };
const WORD: Record<StatusKind, string> = { live: 'Live', part: 'Partly live', plan: 'Planned', prop: 'Proposed', illus: 'Illustrative data' };

/** A status label: plain text with a glyph. Always written in words, never colour alone. */
export function Status({ kind, note }: { kind: StatusKind; note?: string }) {
  return (
    <span className={`st st-${kind}`}>
      <i aria-hidden="true">{GLYPH[kind]}</i>
      {WORD[kind]}
      {note ? `, ${note}` : ''}
    </span>
  );
}

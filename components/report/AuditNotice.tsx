import { depthEffects } from '@/lib/report/audit-notice';
import type { AuditNoticeItem, Report } from '@/lib/types';

// The notice near the top of a report that says what limited this audit (D3, format 11). Failed or unavailable
// research stages, skipped optional sources, reduced research depth and informational notes are shown apart, in
// words, so the meaning never depends on colour and a reduced-depth audit is never called failed. Identity problems
// are not repeated here: the identity banner shows them.

function ItemList({ items }: { items: AuditNoticeItem[] }) {
  return (
    <ul className="mt-1 list-disc space-y-1 pl-5">
      {items.map((item) => (
        <li key={`${item.code}:${item.text}`}>{item.text}</li>
      ))}
    </ul>
  );
}

export function AuditNotice({ report }: { report: Report }) {
  const hasMissingSection = report.methodology.unavailable.length > 0;
  const missingLink = hasMissingSection ? (
    <p className="mt-3">
      <a href="#missing">See what was missing from this audit</a>
    </p>
  ) : null;

  const notice = report.auditNotice;
  if (!notice) {
    // Formats 2 to 10 have no classified notice. Point to the list they do have, without guessing its kind.
    if (report.illustrative || report.version >= 11 || !hasMissingSection) return null;
    return (
      <section aria-labelledby="audit-notice-heading" className="ui mb-8 border-2 border-ink px-4 py-3 text-[0.95rem]">
        <h2 id="audit-notice-heading" className="text-base font-semibold">
          Notes on this audit
        </h2>
        <p className="mt-1">This report lists information that was missing from the audit.</p>
        {missingLink}
      </section>
    );
  }

  const incomplete = notice.items.filter((i) => i.group === 'incomplete');
  const skipped = notice.items.filter((i) => i.group === 'optional_skipped');
  const informational = notice.items.filter((i) => i.group === 'informational');
  const effects = depthEffects(notice.depth);
  if (incomplete.length === 0 && skipped.length === 0 && informational.length === 0 && effects.length === 0) return null;

  return (
    <section aria-labelledby="audit-notice-heading" className="ui mb-8 border-2 border-ink px-4 py-3 text-[0.95rem]" data-testid="audit-notice">
      <h2 id="audit-notice-heading" className="text-base font-semibold">
        {incomplete.length > 0 ? 'This audit is incomplete' : "About this audit's coverage"}
      </h2>
      {incomplete.length > 0 ? (
        <div className="mt-2">
          <p className="font-semibold">Research steps that failed or returned nothing usable:</p>
          <ItemList items={incomplete} />
        </div>
      ) : null}
      {effects.length > 0 ? (
        <div className="mt-2">
          <p className="font-semibold">
            Reduced research depth ({notice.depth}). This audit ran at {notice.depth} depth to stay within the monthly free
            search budget. This is a planned limit, not a failure:
          </p>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            {effects.map((effect) => (
              <li key={effect}>{effect}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {skipped.length > 0 ? (
        <div className="mt-2">
          <p className="font-semibold">Optional sources skipped (not a failure):</p>
          <ItemList items={skipped} />
        </div>
      ) : null}
      {informational.length > 0 ? (
        <div className="mt-2">
          <p className="font-semibold">For information:</p>
          <ItemList items={informational} />
        </div>
      ) : null}
      {missingLink}
    </section>
  );
}

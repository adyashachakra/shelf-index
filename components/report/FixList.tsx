import { fixEvidence, restsOn } from '@/lib/report/pages';
import type { Report } from '@/lib/types';
import { EvidenceRefs, Section } from './parts';

export function FixList({ report }: { report: Report }) {
  return (
    <Section
      id="fix-list"
      title="Prioritised fix list"
      intro="Written by an AI model from this audit's findings. A recommendation appears only if it cites evidence that exists in this audit. The audit measured no sales, conversion or loyalty, so each expected result is a hypothesis to test, not an outcome. A wording screen removes the overclaims it recognises. It cannot catch every one, so check each recommendation against its evidence."
    >
      {report.fixes.length === 0 ? (
        <p className="text-ink-soft">{report.fixesNote ?? 'No recommendation could be tied to evidence in this audit.'}</p>
      ) : (
        <ol>
          {report.fixes.map((fix, index) => (
            <li key={fix.action} className="flex gap-5 border-b border-rule py-5">
              <span className="numeral text-4xl" aria-hidden="true">
                {index + 1}
              </span>
              <div className="min-w-0 max-w-3xl">
                <h3 className="text-[1.15rem] font-semibold">{fix.action}</h3>
                {fix.why ? (
                  <p className="mt-2">
                    <span className="font-semibold">What the evidence shows: </span>
                    {fix.why}
                  </p>
                ) : null}
                {fix.expectedImpact ? (
                  <p className="mt-1">
                    <span className="font-semibold">Hypothesis to test, not a measured result: </span>
                    {fix.expectedImpact}
                  </p>
                ) : null}
                <p className="ui mt-2 text-[0.9rem]">
                  <span className="font-semibold">
                    Order {index + 1} of {report.fixes.length}
                  </span>
                  <span className="text-ink-soft"> (1 is first). </span>
                  <span className="font-semibold">Effort: {fix.effort}.</span>
                </p>
                <p className="ui mt-2 text-[0.9rem]">
                  <span className="font-semibold">Rests on: </span>
                  {restsOn(report, fix)}.
                </p>
                <EvidenceRefs ids={fixEvidence(report, fix)} report={report} label="Supporting evidence" />
              </div>
            </li>
          ))}
        </ol>
      )}
      {report.fixesNote && report.fixes.length > 0 ? <p className="ui mt-4 text-[0.9rem] text-ink-soft">{report.fixesNote}</p> : null}
    </Section>
  );
}

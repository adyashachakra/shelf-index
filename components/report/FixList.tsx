import { answersOf, findingWord, findingsWithoutFix, fixEvidence, listWords, noFixReasons, restsOn } from '@/lib/report/pages';
import { isMeasuredFix, MEASURED_LABEL } from '@/lib/report/render-ready';
import type { Report } from '@/lib/types';
import { EvidenceRefs, Section } from './parts';

export function FixList({ report }: { report: Report }) {
  const reasons = noFixReasons(report);
  const uncovered = findingsWithoutFix(report);
  return (
    <Section
      id="fix-list"
      title="Prioritised fix list"
      intro={`Written by an AI model from this audit's findings. A recommendation appears only if it cites evidence that exists in this audit. The audit measured no sales, conversion or loyalty, so each expected result is a hypothesis to test, not an outcome. A wording screen removes the overclaims it recognises. It cannot catch every one, so check each recommendation against its evidence.${report.fixes.some(isMeasuredFix) ? ` Fixes marked "${MEASURED_LABEL}" are written in code, not by the AI model, from what this audit measured on the brand site and in Gemini's answers.` : ''}`}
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
                {isMeasuredFix(fix) ? <p className="ui mt-1 text-[0.85rem] text-ink-soft">{MEASURED_LABEL}</p> : null}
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
                  <span className="font-semibold">Answers: </span>
                  {answersOf(report, fix).map(findingWord).join(', ') || 'no headline finding'}.
                </p>
                {fix.where ? (
                  <p className="ui mt-1 text-[0.9rem]">
                    <span className="font-semibold">Where to change: </span>
                    {fix.where}
                  </p>
                ) : null}
                {fix.metric ? (
                  <p className="ui mt-1 text-[0.9rem]">
                    <span className="font-semibold">What to track: </span>
                    {fix.metric}
                  </p>
                ) : null}
                {fix.nextAuditCheck ? (
                  <p className="ui mt-1 text-[0.9rem]">
                    <span className="font-semibold">How the next audit checks it: </span>
                    {fix.nextAuditCheck}
                  </p>
                ) : null}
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
      {reasons
        ? reasons.map((r) => (
            <div key={r.findings.join()} className="ui mt-4 max-w-3xl border-l-2 border-clay pl-4 text-[0.95rem]">
              <p>{r.text}</p>
              {r.hypotheses ? (
                <ul className="mt-1 list-disc space-y-2 pl-5">
                  {r.hypotheses.map((h) => (
                    <li key={h.text}>
                      {h.text}
                      <EvidenceRefs ids={h.evidenceIds} report={report} />
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ))
        : uncovered.length > 0 && report.fixes.length > 0 ? (
            <p className="ui mt-4 max-w-3xl border-l-2 border-clay pl-4 text-[0.95rem]">
              No evidence-backed fix yet for {listWords(uncovered.map(findingWord))}.
            </p>
          ) : null}
    </Section>
  );
}

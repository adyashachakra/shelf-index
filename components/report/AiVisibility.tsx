import { KIND_LABEL, marketLine, reasonText, NOT_COMPARABLE, questionKinds, rejectedReason, sentenceCase, splitSentence, wholeOrNothing } from '@/lib/report/pages';
import type { ClaimCheck, Placement, Report, VisibilityRow } from '@/lib/types';
import { EvidenceRefs, Section, SourceLink } from './parts';

function placementText(placement: Placement | undefined): string {
  if (!placement) return 'Not named';
  if (placement.kind === 'recommended') return `Recommended, position ${placement.position}`;
  if (placement.kind === 'mentioned') return 'Named, not recommended';
  if (placement.kind === 'cautioned') return 'Cautioned against';
  return 'Not named';
}

function rowState(row: VisibilityRow): string {
  if (row.state === 'no_answer') return 'No answer (missing data)';
  if (row.state === 'excluded') return "Not counted: outside the brand's range";
  return placementText(row.placement);
}

const VERDICT_TEXT: Record<ClaimCheck['verdict'], string> = {
  supported: 'Supported by a source',
  contradicted: 'Contradicted by a source',
  unverified: 'Could not be verified',
};

export function AiVisibility({ report }: { report: Report }) {
  const detail = report.visibility.detail;
  const profile = report.brandProfile;
  const notRecognised = report.visibility.metric.status === 'not_recognised';
  const kinds = questionKinds(report);
  const split = splitSentence(report);
  const plan = report.questionPlan;
  return (
    <Section
      id="ai-recommendations"
      title="What Gemini says"
      intro={`Eight shopper questions were put to ${report.model} through the Gemini API, one at a time, without naming ${report.brand} and without web search. This measures the Gemini API only. It does not reproduce the Gemini app, and it says nothing about other AI assistants.`}
    >
      {report.visibility.metric.status === 'not_recognised' ? (
        <p className="ui mb-4 max-w-3xl border-l-4 border-ink bg-surface px-4 py-3 text-[0.95rem]">
          <span className="font-semibold">Brand not recognised in this category. </span>
          {report.visibility.metric.reason} The table shows which brands Gemini recommended. The column for {report.brand} is not a measurement.
        </p>
      ) : null}
      <p className="ui mb-3 max-w-3xl text-[0.92rem] text-ink-soft">
        {marketLine(report)}
      </p>
      <p className="ui text-[0.95rem]">
        {detail.counted} of {detail.planned} questions counted.
        {detail.failed > 0 ? ` ${detail.failed} had no answer from Gemini and are treated as missing data, not as zero.` : ''}
        {detail.excluded > 0 ? ` ${detail.excluded} left out as outside the brand's range, each with the evidence shown.` : ''}
        {detail.rangeVerdictsNotUsed && detail.rangeVerdictsNotUsed > 0
          ? ` For ${detail.rangeVerdictsNotUsed} more, Gemini judged the question outside the brand's range, but the brand's own site does not state that it does not offer that kind of product, so ${detail.rangeVerdictsNotUsed === 1 ? 'it is' : 'they are'} counted.`
          : ''}
      </p>
      {split ? (
        <p className="ui mt-2 max-w-3xl text-[0.95rem]">
          <span className="font-semibold">{split}</span> {NOT_COMPARABLE} The two counts are shown side by side and never combined.
        </p>
      ) : null}

      {report.visibilityDiagnosis && report.visibilityDiagnosis.reasons.length > 0 ? (
        <div className="si-hyp mt-4 max-w-3xl">
          <h3 className="ui text-[1.05rem] font-semibold">Why Gemini may not name it (hypothesis)</h3>
          <p className="ui mt-1 text-[0.9rem] text-ink-soft">Each reason rests on evidence from this audit. None is a tested cause.</p>
          <ul className="mt-2 list-disc space-y-2 pl-5">
            {report.visibilityDiagnosis.reasons.map((r) => (
              <li key={r.id}>
                {reasonText(report, r)}
                <EvidenceRefs ids={r.evidenceIds} report={report} />
              </li>
            ))}
          </ul>
          {report.visibilityDiagnosis.listCheck ? (
            <p className="ui mt-2 text-[0.9rem] text-ink-soft">
              &ldquo;Best of&rdquo; list search ({report.visibilityDiagnosis.listCheck.query}): {report.visibilityDiagnosis.listCheck.naming} of {report.visibilityDiagnosis.listCheck.pages} list pages read name {report.brand}.
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="mt-4 overflow-x-auto">
        <table className="ui w-full min-w-[640px] border-collapse text-left text-[0.93rem]">
          <thead>
            <tr className="border-b-2 border-ink">
              <th className="py-2 pr-4 font-semibold">Shopper question</th>
              <th className="py-2 pr-4 font-semibold">{report.brand}</th>
              <th className="py-2 pr-4 font-semibold">Credit</th>
              <th className="py-2 font-semibold">Brands Gemini recommended</th>
            </tr>
          </thead>
          <tbody>
            {detail.rows.map((row) => (
              <tr key={row.answerId} className="border-b border-rule align-top">
                <td className="py-2.5 pr-4">
                  <a href={`#answer-${row.answerId}`}>{row.question}</a>
                  {kinds.get(row.questionId) ? <span className="block text-[0.85rem] text-ink-soft">{KIND_LABEL[kinds.get(row.questionId)!]} question</span> : null}
                </td>
                <td className="py-2.5 pr-4">
                  {notRecognised && row.state === 'counted' ? 'Not compared' : rowState(row)}
                  {row.exclusionReason ? <span className="block text-ink-soft">{row.exclusionReason}</span> : null}
                  {row.rangeVerdictNotUsed ? (
                    <span className="block text-ink-soft">
                      Gemini judged this question outside the brand&apos;s range, but the brand&apos;s site does not state this, so it
                      is counted.
                    </span>
                  ) : null}
                  {row.failureReason ? <span className="block text-ink-soft">{row.failureReason}</span> : null}
                </td>
                <td className="py-2.5 pr-4 tabular-nums">{row.state === 'counted' && row.credit !== undefined ? row.credit.toFixed(2) : 'n/a'}</td>
                <td className="py-2.5">{row.topBrands.length > 0 ? row.topBrands.join(', ') : 'None named'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {plan && (plan.notAsked.length > 0 || plan.rejected.length > 0) ? (
        <div className="ui mt-6 max-w-3xl text-[0.93rem]">
          {plan.notAsked.length > 0 ? (
            <>
              <h3 className="text-[1.05rem] font-semibold">Not asked</h3>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                {plan.notAsked.map((x, i) => (
                  <li key={i}>
                    &ldquo;{x.text}&rdquo;: <span className="text-ink-soft">{sentenceCase(x.reason)}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          {plan.rejected.length > 0 ? (
            <>
              <h3 className="mt-4 text-[1.05rem] font-semibold">Proposed but not used</h3>
              <p className="text-ink-soft">Questions Gemini proposed in its profile answer that failed a check, so a question built from the profile was asked instead.</p>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                {plan.rejected.map((x, i) => (
                  <li key={i}>
                    &ldquo;{x.text}&rdquo;: <span className="text-ink-soft">{rejectedReason(x.reason)}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
      ) : null}

      <div id="gemini-description" className="mt-10 scroll-mt-6">
        <h3 className="text-xl font-semibold">How Gemini describes {report.brand}</h3>
        {!profile ? (
          <p className="mt-2 text-ink-soft">Gemini&apos;s description could not be retrieved in this audit.</p>
        ) : !profile.recognized ? (
          <p className="mt-2">Gemini did not recognise {report.brand} in this category. It was asked not to guess.</p>
        ) : (
          <div className="mt-2 max-w-3xl">
            <p>{profile.description}</p>
            {profile.knownFor.length > 0 ? (
              <p className="ui mt-3 text-[0.95rem]">
                <span className="font-semibold">Known for: </span>
                {profile.knownFor.join('; ')}
              </p>
            ) : null}
            {profile.products.length > 0 ? (
              <p className="ui mt-1 text-[0.95rem]">
                <span className="font-semibold">Products Gemini listed when asked what the brand sells (the model&apos;s own account, not taken from the brand&apos;s site): </span>
                {profile.products.join('; ')}
              </p>
            ) : null}
            {profile.criticisms.length > 0 ? (
              <p className="ui mt-1 text-[0.95rem]">
                <span className="font-semibold">Criticisms it mentions: </span>
                {profile.criticisms.join('; ')}
              </p>
            ) : null}
          </div>
        )}
      </div>

      <div className="mt-10">
        <h3 className="text-xl font-semibold">Gemini&apos;s statements, checked against sources</h3>
        {report.claims.length === 0 ? (
          <p className="mt-2 text-ink-soft">{report.claimsNote ?? 'There were no checkable statements in this audit.'}</p>
        ) : (
          <ul className="mt-3 max-w-3xl">
            {report.claims.map((claim) => (
              <li key={claim.id} className="border-b border-rule py-3">
                <p>{claim.text}</p>
                <p className="ui mt-1 text-[0.9rem]">
                  <span className="font-semibold">{VERDICT_TEXT[claim.verdict]}</span>
                  {claim.url ? (
                    <>
                      {': '}
                      <SourceLink url={claim.url} illustrative={report.illustrative}>
                        source
                      </SourceLink>
                    </>
                  ) : null}
                  {claim.note ? <span className="text-ink-soft"> {claim.note}</span> : null}
                </p>
                {claim.quote ? (
                  <p className="mt-1 text-[0.95rem]">
                    <span className="mark">&ldquo;{wholeOrNothing(claim.quote)}&rdquo;</span>
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        {report.claimsNote && report.claims.length > 0 ? <p className="ui mt-2 text-[0.9rem] text-ink-soft">{report.claimsNote}</p> : null}
      </div>

      <details className="mt-10">
        <summary className="ui cursor-pointer text-[1.05rem] font-semibold">Read Gemini&apos;s saved answers in full</summary>
        <div className="mt-4 space-y-6">
          {[...report.answers, ...(report.signatureAnswer ? [report.signatureAnswer] : [])].map((answer) => (
            <div key={answer.id} id={answer.id === 'GS' ? 'signature-answer' : `answer-${answer.id}`} className="scroll-mt-6 bg-surface p-4">
              <p className="ui font-semibold">{answer.question}</p>
              {answer.kind ? <p className="ui text-[0.85rem] text-ink-soft">{KIND_LABEL[answer.kind]} question{answer.reason ? `. Why asked: ${answer.reason}` : ''}</p> : null}
              {answer.status === 'answered' ? (
                <p className="mt-2 text-[0.98rem]">{answer.answer}</p>
              ) : (
                <p className="mt-2 text-ink-soft">No answer: {answer.failureReason ?? 'Gemini did not respond'}.</p>
              )}
            </div>
          ))}
        </div>
      </details>
    </Section>
  );
}

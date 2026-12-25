import { contrastLine, tallyFor } from '@/lib/report/pages';
import type { Disagreement, Report } from '@/lib/types';
import { EvidenceRefs, Section } from './parts';

// Each point is a reading of the evidence, not a finding: labelled and styled as a hypothesis to test.
const KIND_TEXT: Record<Disagreement['kind'], string> = {
  disagreement: 'Disagreement, a hypothesis to test',
  opportunity: 'Opportunity, a hypothesis to test',
  risk: 'Risk, a hypothesis to test',
};

export function Disconnect({ report }: { report: Report }) {
  const d = report.disconnect;
  return (
    <Section id="disconnect" title="The disconnect">
      {d.status === 'assessed' ? (
        <p className="max-w-3xl text-[1.3rem] leading-snug">
          <span className="mark">{contrastLine(report) ?? d.headline}</span>
        </p>
      ) : (
        <p className="max-w-3xl text-[1.1rem]">{d.reason}</p>
      )}
      <p className="ui mt-3 max-w-3xl text-[0.9rem] text-ink-soft">
        The headline compares the two scores and is calculated. The points below are an AI model&apos;s reading of the
        evidence: each one is shown only because it cites a real Gemini answer and real audience evidence from this audit.
        The number of sources behind each point is counted and shown, because a point resting on two reports is not a
        finding about all customers.
      </p>

      {d.disagreements.length === 0 ? (
        <p className="mt-6 text-ink-soft">
          {d.note ?? 'No specific point of difference could be tied to evidence on both sides, so none is shown.'}
        </p>
      ) : (
        <ul className="mt-6 grid gap-4">
          {d.disagreements.map((item) => (
            <li key={item.title} className="si-hyp">
              <p className="ui text-[0.85rem] font-semibold text-ink-soft">{KIND_TEXT[item.kind]}</p>
              <h3 className="mt-1 text-xl font-semibold">{item.title}</h3>
              <div className="mt-3 grid gap-6 md:grid-cols-2">
                <div>
                  <p className="ui text-[0.9rem] font-semibold">
                    Reported in {tallyFor(report, item.audienceEvidenceIds)}
                  </p>
                  <p className="mt-1">{item.audienceSays}</p>
                  <EvidenceRefs ids={item.audienceEvidenceIds} report={report} />
                </div>
                <div>
                  <p className="ui text-[0.9rem] font-semibold">Gemini says</p>
                  <p className="mt-1">{item.geminiSays}</p>
                  <EvidenceRefs ids={item.geminiEvidenceIds} report={report} />
                </div>
              </div>
              {item.implication ? (
                <p className="mt-3 max-w-3xl">
                  <span className="ui text-[0.9rem] font-semibold">Possible implication, not measured: </span>
                  {item.implication}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

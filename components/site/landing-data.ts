import { evidenceClass } from '@/lib/evidence/relevance';
import { EXAMPLE_REPORT } from '@/lib/report/example-report';

// Every number on the landing page comes from the illustrative example report (lib/report/example-report.ts),
// and is labelled as an example where it appears. Nothing here is a real audit result.
const r = EXAMPLE_REPORT;

function score(metric: { status: string; score?: number }): number | null {
  return metric.status === 'scored' && typeof metric.score === 'number' ? metric.score : null;
}

const mentionCounts = new Map<string, number>();
for (const answer of r.answers) {
  if (answer.status !== 'answered') continue;
  for (const rec of (answer.recommendations ?? [])) mentionCounts.set(rec.brand, (mentionCounts.get(rec.brand) ?? 0) + 1);
}
const totalMentions = [...mentionCounts.values()].reduce((a, b) => a + b, 0);

export const EXAMPLE = {
  brand: r.brand,
  category: r.category.label,
  visibility: score(r.visibility.metric),
  appearances: r.visibility.detail.appearances,
  counted: r.visibility.detail.counted,
  perception: score(r.perception.metric),
  opinions: r.perception.detail.raw.counted,
  sources: r.perception.detail.uniqueSources,
  gap: score(r.contentGap.metric),
  gapMissing: r.contentGap.detail.checklist.filter((item) => evidenceClass(item) === 'not_addressed').length,
  gapItems: r.contentGap.detail.checklist.length,
  pagesRead: r.contentGap.detail.pagesRead,
  firstAnswer: (() => {
    const a = r.answers.find((x) => x.status === 'answered' && !(x.recommendations ?? []).some((rec) => rec.brand === r.brand)) ?? r.answers[0];
    return { question: a.question, brands: (a.recommendations ?? []).slice(0, 3).map((rec) => rec.brand) };
  })(),
  share: [...mentionCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([brand, n]) => ({ brand, n, pct: totalMentions ? Math.round((n / totalMentions) * 100) : 0, audited: brand === r.brand })),
  totalMentions,
  questions: r.answers.map((a) => ({
    id: a.id,
    question: a.question,
    answered: a.status === 'answered',
    brands: a.status === 'answered' ? (a.recommendations ?? []).map((rec) => rec.brand) : [],
  })),
};

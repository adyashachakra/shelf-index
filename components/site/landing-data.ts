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

// On the landing page the example's invented brand names would mean nothing to a first-time visitor, so
// brands are shown by their role: "Your brand" for the audited brand, "Competitor A, B, C…" for the brands
// Gemini named, lettered by how often they were named. The figures are the example report's, unchanged.
const rivalsByMentions = [...mentionCounts.entries()].filter(([b]) => b !== r.brand).sort((a, b) => b[1] - a[1]).map(([b]) => b);
for (const row of r.competitors.rows) if (!row.isAuditedBrand && !rivalsByMentions.includes(row.name)) rivalsByMentions.push(row.name);
export function role(brand: string): string {
  if (brand === r.brand) return 'Your brand';
  const i = rivalsByMentions.indexOf(brand);
  return i >= 0 ? `Competitor ${String.fromCharCode(65 + i)}` : 'Another brand';
}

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
    return { question: a.question, brands: (a.recommendations ?? []).slice(0, 3).map((rec) => role(rec.brand)) };
  })(),
  share: [...mentionCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([brand, n]) => ({ brand: role(brand), n, pct: totalMentions ? Math.round((n / totalMentions) * 100) : 0, audited: brand === r.brand })),
  totalMentions,
  questions: r.answers.map((a) => ({
    id: a.id,
    question: a.question,
    answered: a.status === 'answered',
    brands: a.status === 'answered' ? (a.recommendations ?? []).map((rec) => role(rec.brand)) : [],
  })),
  split: { positive: r.perception.detail.raw.positive, neutral: r.perception.detail.raw.mixed, negative: r.perception.detail.raw.negative },
  map: r.competitors.rows
    .filter((row) => row.visibility.status === 'scored' && row.sentiment.status === 'scored')
    .map((row) => ({
      name: role(row.name),
      audited: row.isAuditedBrand,
      x: row.visibility.status === 'scored' ? row.visibility.score : 0,
      y: row.sentiment.status === 'scored' ? row.sentiment.score : 0,
    })),
  rivals: rivalsByMentions.length,
};

// Competitors are taken from Gemini's own answers: the brands it recommended most, other than
// the audited brand. Their visibility uses the same formula over the same counted questions.

import { sameBrand } from '../evidence/brand-match';
import type { GeminiAnswer } from '../types';
import { creditFor, placementOf, verifiedRecommendations } from './visibility';

export interface CompetitorRank {
  name: string;
  credit: number;
  appearances: number;
}

export function rankCompetitors(answers: GeminiAnswer[], brand: string, limit = 3): CompetitorRank[] {
  const groups: { names: Map<string, number>; credit: number; appearances: number }[] = [];
  for (const answer of answers) {
    if (answer.status !== 'answered') continue;
    const recs = verifiedRecommendations(answer);
    recs.forEach((rec, index) => {
      if (sameBrand(rec.brand, brand)) return;
      let group = groups.find((g) => [...g.names.keys()].some((name) => sameBrand(name, rec.brand)));
      if (!group) {
        group = { names: new Map(), credit: 0, appearances: 0 };
        groups.push(group);
      }
      group.names.set(rec.brand, (group.names.get(rec.brand) ?? 0) + 1);
      group.credit += creditFor({ kind: 'recommended', position: index + 1 });
      group.appearances += 1;
    });
  }
  return groups
    .map((g) => {
      // Display the most frequent spelling; on a tie, the shortest.
      const name = [...g.names.entries()].sort((a, b) => b[1] - a[1] || a[0].length - b[0].length)[0][0];
      return { name, credit: Math.round(g.credit * 100) / 100, appearances: g.appearances };
    })
    .sort((a, b) => b.credit - a.credit || b.appearances - a.appearances || a.name.localeCompare(b.name))
    .slice(0, limit);
}

/** The visibility formula for any brand over a fixed set of questions. */
export function visibilityOverQuestions(
  brand: string,
  answers: GeminiAnswer[],
  questionIds: Set<string>,
): { score: number | null; appearances: number; counted: number } {
  let credit = 0;
  let counted = 0;
  let appearances = 0;
  for (const answer of answers) {
    if (answer.status !== 'answered' || !questionIds.has(answer.questionId)) continue;
    const placement = placementOf(answer, brand);
    credit += creditFor(placement);
    counted += 1;
    if (placement.kind === 'recommended' || placement.kind === 'mentioned') appearances += 1;
  }
  return { score: counted > 0 ? Math.round((100 * credit) / counted) : null, appearances, counted };
}

/** How often a rival is named in the counted answers, counted the way visibility counts it. */
export interface RivalCounts {
  /** Counted answers that recommend it or name it without a warning (the table's "named in"). */
  named: number;
  /** Counted answers that recommend it (page 5's share of voice counts these). */
  recommended: number;
  /** Counted answers. */
  counted: number;
  /** Counted brand-specific answers that name it. */
  specific: number;
}

/**
 * One count for every place a rival's mentions are shown (Adyasha Chakra, 26 Dec 2026: All-Clad was "named in 5
 * answers", "4 of 8" and "4 answers in all" in the Our Place report). The table, the rival's reason and the share of
 * voice all read it from here.
 */
export function rivalCounts(name: string, answers: GeminiAnswer[], countedQuestionIds: Set<string>, specificQuestionIds: Set<string>): RivalCounts {
  const out: RivalCounts = { named: 0, recommended: 0, counted: 0, specific: 0 };
  for (const answer of answers) {
    if (answer.status !== 'answered' || !countedQuestionIds.has(answer.questionId)) continue;
    out.counted += 1;
    const placement = placementOf(answer, name);
    if (placement.kind === 'recommended') out.recommended += 1;
    if (placement.kind === 'recommended' || placement.kind === 'mentioned') {
      out.named += 1;
      if (specificQuestionIds.has(answer.questionId)) out.specific += 1;
    }
  }
  return out;
}

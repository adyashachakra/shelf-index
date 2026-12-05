// The notice at the top of a report that says what limited this audit (format 11).
//
// Four kinds of limitation are kept apart, so the reader is told what actually happened:
//   - incomplete: a research stage failed or was unavailable, the audit reached its Gemini request limit, or a
//     visibility question got no usable answer. (A valid answer that simply does not mention the brand is a result,
//     not a failure, and is never listed.)
//   - optional_skipped: an optional source was not used for a reason that is not a failure.
//   - reduced depth: the audit ran at reduced or minimal research depth to stay inside the monthly free search
//     budget. This is a planned limit and is never described as a failure.
//   - informational: something worth knowing that does not remove data.
// Identity problems are left out: the identity banner already shows them, and showing them twice would repeat one
// issue as two.

import type { AuditNotice, AuditNoticeGroup, AuditNoticeItem, Tier, WarningCode } from '../types';

export const NOTICE_GROUP: Record<WarningCode, AuditNoticeGroup | 'identity'> = {
  site_unanalysed: 'incomplete',
  site_unidentified: 'incomplete',
  perception_unanalysed: 'incomplete',
  competitors_unanalysed: 'incomplete',
  reddit_unavailable: 'incomplete',
  reviews_unavailable: 'incomplete',
  youtube_incomplete: 'incomplete',
  profile_unavailable: 'incomplete',
  claims_unchecked: 'incomplete',
  comparison_unavailable: 'incomplete',
  fixes_unavailable: 'incomplete',
  youtube_skipped_no_key: 'optional_skipped',
  questions_fallback: 'informational',
  identity_domain_verified: 'identity',
  identity_unchecked: 'identity',
};

export const GEMINI_CEILING_NOTICE = 'The audit reached its limit of Gemini requests, so some steps did not run.';
export const UNCLASSIFIED_NOTICE =
  'This audit started before limitations were classified. The full list is under "What was missing from this audit".';

/** What reduced or minimal depth actually changed. Empty for a full-depth audit. */
export function depthEffects(tier: Tier): string[] {
  if (tier === 'reduced') {
    return ['Competitor sentiment was skipped.', "Gemini's claims about the brand were checked with one web search instead of two."];
  }
  if (tier === 'minimal') {
    return [
      'Competitor sentiment was skipped.',
      "Gemini's claims about the brand were not checked with a web search.",
      "Only one search of the brand's own site was made, instead of two.",
    ];
  }
  return [];
}

export interface AuditNoticeInput {
  /** Coded warnings from the audit (format 11 audits). Undefined for an audit started before codes existed. */
  notices?: { code: WarningCode; text: string }[];
  /** All warning texts the audit raised, used only when `notices` is undefined. */
  warnings: string[];
  geminiCeilingReached: boolean;
  /** Visibility questions for which Gemini gave no usable answer. */
  unansweredQuestions: number;
  plannedQuestions: number;
  tier: Tier;
}

/** The notice for a new report, or undefined when there is nothing to say. */
export function buildAuditNotice(input: AuditNoticeInput): AuditNotice | undefined {
  const items: AuditNoticeItem[] = [];
  if (input.geminiCeilingReached) items.push({ code: 'gemini_ceiling', group: 'incomplete', text: GEMINI_CEILING_NOTICE });
  if (input.notices) {
    for (const notice of input.notices) {
      const group = NOTICE_GROUP[notice.code];
      if (group === 'identity') continue;
      items.push({ code: notice.code, group, text: notice.text });
    }
  } else if (input.warnings.length > 0) {
    items.push({ code: 'unclassified', group: 'incomplete', text: UNCLASSIFIED_NOTICE });
  }
  if (input.unansweredQuestions > 0) {
    const n = input.unansweredQuestions;
    items.push({
      code: 'questions_unanswered',
      group: 'incomplete',
      text: `${n} of the ${input.plannedQuestions} visibility questions got no usable answer from Gemini, so ${n === 1 ? 'it is' : 'they are'} left out of the visibility score.`,
    });
  }
  if (items.length === 0 && input.tier === 'full') return undefined;
  return { items, depth: input.tier };
}

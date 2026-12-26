// A strong disagreement between publications and customers (Adyasha Chakra, 26 Dec 2026, after the Our Place audit,
// where publications scored 79 and customers 19). Pure, read from the voice scores the perception page already shows.

/**
 * Publications and customers disagree strongly when their scores are this many points apart or more. PROPOSED
 * threshold (26 Dec 2026), not tuned on real audits; the Our Place audit's 79 against 19 is 60 points apart.
 */
export const VOICE_GAP = 30;

export interface VoiceGap {
  customer: number;
  publication: number;
  /** publication - customer, rounded. Positive when publications score the brand higher. */
  gap: number;
  /** The counted opinions behind each side (format 13), or [] when the report does not record them. */
  customerIds: string[];
  publicationIds: string[];
}

/**
 * A strong disagreement between publications and customers (Adyasha Chakra, 26 Dec 2026), from the voice scores the
 * perception page already shows, or null. Each voice score needs at least 5 counted opinions (lib/scoring/perception.ts).
 */
export function voiceGap(detail: { voiceScores?: { customer: number | null; publication: number | null }; voiceIds?: { customer: string[]; publication: string[] } }): VoiceGap | null {
  const c = detail.voiceScores?.customer;
  const p = detail.voiceScores?.publication;
  if (c === null || c === undefined || p === null || p === undefined) return null;
  if (Math.abs(p - c) < VOICE_GAP) return null;
  return { customer: c, publication: p, gap: Math.round(p - c), customerIds: detail.voiceIds?.customer ?? [], publicationIds: detail.voiceIds?.publication ?? [] };
}


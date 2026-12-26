// Audience perception: pure arithmetic over labeled evidence.
//
// Counted item = relevant to the brand, not brand-created, sentiment not neutral.
// Weight by voice: customer 1.0 · creator, publication or unclear 0.5
// Score = round(100 × (positive + 0.5 × mixed) ÷ (positive + mixed + negative)), weighted counts.
// Insufficient data: fewer than 8 counted items, or fewer than 3 distinct sources.
// Confidence (sample size AND diversity), stricter since format 12 (Adyasha Chakra, 17 Dec 2026: a thin sample cannot
// be "high"). Independent sources are counted under the one rule (lib/report/sources.ts):
//   High   = 25+ counted items, 8+ independent sources, 2+ voices, AND customer discussions (Reddit or forums) among them
//   Medium = 12+ counted items, 4+ independent sources
//   Low    = anything else that clears the minimum
// Raw (unweighted) counts are kept separately from the weighted counts used in the score.

import type {
  ConfidenceLevel,
  CountedVoice,
  EvidenceItem,
  EvidenceLabel,
  Metric,
  PerceptionDetail,
  SampleCounts,
  SentimentCounts,
} from '../types';
import { siteOf, tallyItems } from '../report/sources';

export const VOICE_WEIGHTS: Record<CountedVoice, number> = {
  customer: 1,
  creator: 0.5,
  publication: 0.5,
  unclear: 0.5,
};
export const MIN_COUNTED_ITEMS = 8;
export const MIN_DISTINCT_SOURCES = 3;
export const MIN_ITEMS_FOR_VOICE_SCORE = 5;

function emptyCounts(): SampleCounts {
  return { discussions: 0, reviews: 0, videos: 0, comments: 0 };
}

function countKey(item: EvidenceItem): keyof SampleCounts {
  if (item.kind === 'discussion') return 'discussions';
  if (item.kind === 'youtube_video') return 'videos';
  if (item.kind === 'youtube_comment') return 'comments';
  return 'reviews';
}

/** The score formula on its own. Returns null when there is nothing to count. */
export function sentimentScore(counts: SentimentCounts): number | null {
  const total = counts.positive + counts.mixed + counts.negative;
  if (total <= 0) return null;
  return Math.round((100 * (counts.positive + 0.5 * counts.mixed)) / total);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Words that reject a product, in an item's own title or text (Aesop acceptance audit, 25 Dec 2026: a video titled
 * "4 Skincare Products I Won't Buy" must not count as praise). A comment is judged by its own text only, never by the
 * title of the video it sits under.
 */
const REJECTS = /\b(won'?t buy|will not buy|wouldn'?t buy|would not buy|not buying|don'?t buy|do not buy|never buy(ing)? again|not worth (it|the money|the price)|waste of money|overrated|regret (buying|purchasing)|products? (i|you) (don'?t|do not) need|skip (it|this|these)|avoid (it|this|these|them))\b/i;

export function rejectsProducts(item: EvidenceItem): boolean {
  const own = item.kind === 'youtube_comment' ? item.text : `${item.title ?? ''} ${item.text ?? ''}`;
  return REJECTS.test((own ?? '').replace(/[\u2018\u2019]/g, "'"));
}

export function scorePerception(
  items: EvidenceItem[],
  labels: EvidenceLabel[],
): { metric: Metric; detail: PerceptionDetail } {
  const labelById = new Map(labels.map((l) => [l.id, l]));
  const raw = { positive: 0, mixed: 0, negative: 0, counted: 0, neutral: 0, irrelevant: 0, brandCreated: 0 };
  const weighted = { positive: 0, mixed: 0, negative: 0, total: 0 };
  const byVoice: Record<CountedVoice, number> = { customer: 0, creator: 0, publication: 0, unclear: 0 };
  const perVoice: Record<'customer' | 'creator' | 'publication', SentimentCounts> = {
    customer: { positive: 0, mixed: 0, negative: 0 },
    creator: { positive: 0, mixed: 0, negative: 0 },
    publication: { positive: 0, mixed: 0, negative: 0 },
  };
  const sources = new Set<string>();
  const relevantSources = new Set<string>();
  const domains = new Set<string>();
  let itemsLabeled = 0;
  const countedItems: EvidenceItem[] = [];
  const voiceIds: { customer: string[]; creator: string[]; publication: string[] } = { customer: [], creator: [], publication: [] };
  // Material read -> material about the brand -> opinions counted, by kind of material.
  const sample = { read: emptyCounts(), aboutBrand: emptyCounts(), counted: emptyCounts() };

  for (const item of items) {
    const kind = countKey(item);
    sample.read[kind] += 1;
    const label = labelById.get(item.id);
    if (!label) continue;
    itemsLabeled += 1;
    if (label.relevant) {
      sample.aboutBrand[kind] += 1;
      relevantSources.add(item.sourceUrl || item.url);
    }
    if (!label.relevant) {
      raw.irrelevant += 1;
      continue;
    }
    if (label.voice === 'brand') {
      raw.brandCreated += 1;
      continue;
    }
    if (label.sentiment === 'neutral') {
      raw.neutral += 1;
      continue;
    }
    const voice: CountedVoice = label.voice;
    const weight = VOICE_WEIGHTS[voice];
    // An item labelled positive whose own words reject the brand's products is counted as mixed, never as positive.
    const sentiment = label.sentiment === 'positive' && rejectsProducts(item) ? 'mixed' : label.sentiment;
    raw[sentiment] += 1;
    raw.counted += 1;
    sample.counted[kind] += 1;
    weighted[sentiment] += weight;
    weighted.total += weight;
    byVoice[voice] += 1;
    if (voice !== 'unclear') {
      perVoice[voice][sentiment] += 1;
      voiceIds[voice].push(item.id);
    }
    sources.add(item.sourceUrl || item.url);
    if (item.domain) domains.add(siteOf(`https://${item.domain}/`));
    countedItems.push(item);
  }

  const sourceTypes = (['customer', 'creator', 'publication'] as const).filter((v) => byVoice[v] > 0);
  const voiceScore = (voice: 'customer' | 'creator' | 'publication'): number | null =>
    byVoice[voice] >= MIN_ITEMS_FOR_VOICE_SCORE ? sentimentScore(perVoice[voice]) : null;

  const detail: PerceptionDetail = {
    itemsRetrieved: items.length,
    itemsLabeled,
    raw,
    weighted: {
      positive: round2(weighted.positive),
      mixed: round2(weighted.mixed),
      negative: round2(weighted.negative),
      total: round2(weighted.total),
    },
    uniqueSources: sources.size,
    sourcesAboutBrand: relevantSources.size,
    uniqueDomains: [...domains].sort(),
    sourceTypes,
    byVoice,
    voiceScores: {
      customer: voiceScore('customer'),
      creator: voiceScore('creator'),
      publication: voiceScore('publication'),
    },
    voiceIds,
    sponsoredItems: items
      .filter((item) => item.sponsored && item.sponsored.length > 0)
      .map((item) => ({ evidenceId: item.id, signals: item.sponsored ?? [] })),
    sample,
  };

  if (raw.counted < MIN_COUNTED_ITEMS) {
    return {
      metric: {
        status: 'insufficient',
        reason: `Only ${raw.counted} usable opinion${raw.counted === 1 ? '' : 's'} about the brand were found (at least ${MIN_COUNTED_ITEMS} are needed).`,
      },
      detail,
    };
  }
  if (sources.size < MIN_DISTINCT_SOURCES) {
    return {
      metric: {
        status: 'insufficient',
        reason: `The ${raw.counted} usable opinions come from only ${sources.size} thread${sources.size === 1 ? '' : 's'}, page${sources.size === 1 ? '' : 's'} or video${sources.size === 1 ? '' : 's'} (at least ${MIN_DISTINCT_SOURCES} are needed).`,
      },
      detail,
    };
  }

  const score = sentimentScore(weighted) ?? 0;
  const independent = tallyItems(countedItems, items).sources;
  const discussions = sample.counted.discussions;
  let confidence: ConfidenceLevel = 'low';
  if (raw.counted >= 25 && independent >= 8 && sourceTypes.length >= 2 && discussions > 0) confidence = 'high';
  // Under 20 counted opinions is a small sample: low confidence (Adyasha Chakra, 25 Dec 2026; was 12).
  else if (raw.counted >= 20 && independent >= 4) confidence = 'medium';
  const notHigh =
    confidence === 'high'
      ? ''
      : raw.counted < 20
        ? ' Low: a small sample, fewer than 20 counted opinions.'
        : raw.counted < 25
        ? ' Not high: fewer than 25 counted opinions.'
        : independent < 8
          ? ' Not high: fewer than 8 independent sources.'
          : sourceTypes.length < 2
            ? ' Not high: only one kind of voice was heard.'
            : ' Not high: no customer discussions (Reddit or forums) were found.';
  const typeList = sourceTypes.length > 0 ? sourceTypes.join(', ') : 'none identified';
  return {
    metric: {
      status: 'scored',
      score,
      confidence,
      confidenceReason: `${raw.counted} counted opinions from ${independent} independent source${independent === 1 ? '' : 's'}, ${discussions} from customer discussions. Voices heard: ${typeList}.${notHigh}`,
    },
    detail,
  };
}

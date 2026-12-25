// Theme checks for audience evidence. Pure functions, no network. Used by the perception stage.
//
// Gemini proposes praise and complaint themes and names the evidence items behind each. The code keeps a theme only
// when at least two real, relevant items support it, and an item supports a theme only when its own sentiment label
// fits the theme: a complaint needs items labelled negative or mixed, praise needs positive or mixed. An item that
// says the opposite ("no sticky after-feel" cited for a "sticky texture" complaint) is not evidence for the theme.

import type { EvidenceItem, EvidenceLabel, Theme, ThemeScope } from '../types';
import type { LabelsOutput } from '../validation/model-output';
import { stripSourceCounts, withoutOverclaim } from './overclaim';
import { normalizeForMatch, quoteAppearsIn } from './quotes';
import { tallyItems, tallyText } from '../report/sources';

export type ThemeKind = 'praise' | 'complaint';
type RawTheme = LabelsOutput['praise_themes'][number];

/** Can an item with this sentiment label support a theme of this kind? */
export function sentimentFitsTheme(sentiment: EvidenceLabel['sentiment'] | undefined, kind: ThemeKind): boolean {
  if (sentiment === 'mixed') return true;
  return kind === 'complaint' ? sentiment === 'negative' : sentiment === 'positive';
}

export interface ThemeContext {
  byId: Map<string, EvidenceItem>;
  labelById: Map<string, EvidenceLabel>;
}

/**
 * The themes that survive the checks, and how many proposed themes were dropped.
 * Counts (items, separate sources) are taken from the evidence that remains after filtering.
 */
export function validateThemes(raw: RawTheme[], kind: ThemeKind, { byId, labelById }: ThemeContext): { themes: Theme[]; dropped: number } {
  const supports = (id: string): boolean => {
    const label = labelById.get(id);
    return byId.has(id) && label?.relevant === true && sentimentFitsTheme(label.sentiment, kind);
  };
  const themes: Theme[] = [];
  let dropped = 0;
  for (const theme of raw) {
    const ids = [...new Set(theme.evidence_ids)].filter(supports);
    if (ids.length < 2) {
      dropped += 1;
      continue;
    }
    // The quote shown under a theme must come from an item that supports it, and must appear in that item.
    const quoteSource = byId.get(theme.quote_evidence_id);
    const quoteOk =
      quoteSource !== undefined && supports(theme.quote_evidence_id) && theme.quote_text !== '' && quoteAppearsIn(theme.quote_text, quoteSource.text);
    // Counted here, not by the model: how many separate threads, pages or videos show the theme.
    const cited = ids.map((id) => byId.get(id)).filter((item) => item !== undefined);
    const sourceCount = new Set(cited.map((item) => item.sourceUrl || item.url)).size;
    // "About one product" is kept only when that product's name is in the cited evidence.
    const product = normalizeForMatch(theme.product);
    const productNamed = product.length >= 3 && cited.some((item) => normalizeForMatch(`${item.title} ${item.text}`).includes(product));
    const scope: ThemeScope = theme.scope === 'one_product' && productNamed ? 'product' : theme.scope === 'brand_overall' ? 'brand' : 'unclear';
    // A complaint summary that states a cause or generalises beyond these reports is replaced
    // by a plain count. The customers' own words remain available in the linked sources.
    const stated = stripSourceCounts(theme.summary); // the count shown beside it comes from the code
    const summary =
      kind === 'complaint'
        ? withoutOverclaim(stated, `Reported in ${tallyText(tallyItems(cited, [...byId.values()]))}, in their own words. See the sources listed here.`)
        : stated;
    // The same check on the short label: a label is a topic, not a verdict.
    const label = kind === 'complaint' ? withoutOverclaim(theme.label, `Reported experience ${themes.length + 1}`) : theme.label;
    themes.push({
      label,
      summary,
      evidenceIds: ids,
      ...(quoteOk ? { quote: { evidenceId: theme.quote_evidence_id, text: theme.quote_text } } : {}),
      itemCount: ids.length,
      sourceCount,
      scope,
      ...(scope === 'product' ? { product: theme.product } : {}),
    });
  }
  return { themes, dropped };
}

/**
 * The verified passages a "complaint as fact" finding may show (V1.2 M3, N1). Only the quote of the complaint theme
 * the finding is about is used: the theme that shares the most evidence ids with the finding. If no theme shares any,
 * or two or more share the same largest number, no passage is shown, so a finding about one complaint never shows
 * the quote of another. Other cited items are listed without an excerpt.
 */
export function complaintPassagesFor(complaints: readonly Theme[], insightEvidenceIds: readonly string[]): Map<string, string> {
  const cited = new Set(insightEvidenceIds);
  let best: Theme | null = null;
  let bestOverlap = 0;
  let tie = false;
  for (const theme of complaints) {
    const overlap = new Set(theme.evidenceIds.filter((id) => cited.has(id))).size;
    if (overlap > bestOverlap) {
      best = theme;
      bestOverlap = overlap;
      tie = false;
    } else if (overlap === bestOverlap && overlap > 0) {
      tie = true;
    }
  }
  const passages = new Map<string, string>();
  if (best && !tie && best.quote && cited.has(best.quote.evidenceId)) passages.set(best.quote.evidenceId, best.quote.text);
  return passages;
}

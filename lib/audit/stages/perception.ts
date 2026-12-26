import 'server-only';
import { verifiedPriceTier } from '../../evidence/price';
import { clip } from '../../evidence/normalize';
import { validateThemes } from '../../evidence/themes';
import { needsStrictIdentity } from '../../evidence/identity';
import type { AdvocacyNote, Concern, EvidenceLabel, PricePosition } from '../../types';
import type { LabelsOutput } from '../../validation/model-output';
import type { StageContext } from '../context';
import { audienceItems, sourceLabel } from '../evidence-builders';
import type { LabelsData } from '../job';
import { labelEvidencePrompt } from '../prompts';

const EMPTY: LabelsData = {
  available: false,
  labels: [],
  praise: [],
  complaints: [],
  concerns: [],
  advocacy: [],
  creatorVsCustomer: '',
  droppedThemes: 0,
  pricePosition: null,
};

/**
 * Stage 6: Gemini labels each piece of audience evidence (relevant? whose voice? what sentiment?)
 * and proposes themes. The code then checks every id and quote: a theme must be supported by
 * at least two real evidence items, and a quote is kept only if it appears in its source.
 */
export async function runPerception(ctx: StageContext): Promise<'done' | 'continue'> {
  if (ctx.data.labels) return 'done';
  const { meta } = ctx;
  const items = audienceItems(ctx.data);

  if (items.length === 0) {
    await ctx.save('labels', EMPTY);
    ctx.note('perception', 'No audience evidence was found');
    return 'done';
  }

  // What is already known about who the brand is, so the reader can tell it from a business with a similar name.
  const identity = ctx.data.identity;
  const contextText =
    ctx.data.profile?.recognized === true && ctx.data.profile.description !== ''
      ? `Gemini describes the brand: ${clip(ctx.data.profile.description, 300)}`
      : identity?.verifiedDomain
        ? `The brand's official website is ${identity.verifiedDomain}.`
        : '';

  const result = await ctx.gemini(
    labelEvidencePrompt(
      meta.brand,
      meta.categoryLabel,
      items.map((item) => ({ id: item.id, source: sourceLabel(item), title: clip(item.title, 120), text: item.text })),
      contextText,
    ),
    'perception',
  );
  if (result === null) {
    await ctx.save('labels', EMPTY);
    ctx.warn('The audience evidence was collected but could not be analysed, so audience perception has no score.', 'perception_unanalysed');
    ctx.note('perception', 'Analysis unavailable');
    return 'done';
  }

  const byId = new Map(items.map((item) => [item.id, item]));
  const labels: EvidenceLabel[] = [];
  const seen = new Set<string>();
  // An item the reader shows to be about a different business is recorded as such and counts as no evidence about
  // this brand. "Unclear" is also set aside when the name is short or the brand is unknown to Gemini, because there
  // an unverified item is more likely to be about something else than about the brand.
  const strict = needsStrictIdentity(meta.brand, identity);
  for (const { same_business: sameBusiness, ...label } of result.data.labels) {
    if (!byId.has(label.id) || seen.has(label.id)) continue;
    seen.add(label.id);
    // "Mixed" (the item discusses both this brand and a look-alike) is unverified for every brand, whatever Gemini knows.
    const mixed = sameBusiness === 'mixed';
    const different = mixed || sameBusiness === 'no' || (strict && sameBusiness === 'unclear');
    labels.push(different ? { ...label, relevant: false, sameBusiness: false, ...(mixed ? { mixedBrand: true as const } : {}) } : label);
  }
  const labelById = new Map(labels.map((l) => [l.id, l]));
  const relevant = (id: string) => labelById.get(id)?.relevant === true;

  // Themes keep only evidence whose own sentiment fits them (complaints: negative or mixed; praise: positive or
  // mixed), and need at least two such items. See lib/evidence/themes.ts.
  const themeContext = { byId, labelById };
  const praiseResult = validateThemes(result.data.praise_themes, 'praise', themeContext);
  const complaintResult = validateThemes(result.data.complaint_themes, 'complaint', themeContext);
  const praise = praiseResult.themes;
  const complaints = complaintResult.themes;
  const dropped = praiseResult.dropped + complaintResult.dropped;

  const concerns: Concern[] = [];
  for (const concern of result.data.concerns) {
    const ids = [...new Set(concern.evidence_ids)].filter((id) => byId.has(id) && relevant(id));
    if (ids.length < 2) continue;
    concerns.push({ id: `c${concerns.length + 1}`, label: concern.label, evidenceIds: ids });
  }

  const advocacy: AdvocacyNote[] = [];
  for (const entry of result.data.advocacy) {
    const label = labelById.get(entry.evidence_id);
    if (!label || !label.relevant || label.voice !== 'customer' || label.sentiment !== 'positive') continue;
    if (advocacy.some((a) => a.evidenceId === entry.evidence_id)) continue;
    advocacy.push({ evidenceId: entry.evidence_id, note: entry.note });
  }

  // Price position: kept only if the quoted words are in the item, name one price tier and are about this brand.
  let pricePosition: PricePosition | null = null;
  const claimed = result.data.price_position;
  const priceSource = byId.get(claimed.evidence_id);
  if (priceSource && relevant(priceSource.id)) {
    const tier = verifiedPriceTier({ tier: claimed.tier, quote: claimed.quote, title: priceSource.title, text: priceSource.text, brand: meta.brand, ownSite: false });
    if (tier) {
      pricePosition = { tier, origin: 'independent_source', evidenceId: priceSource.id, url: priceSource.url, domain: priceSource.domain, quote: claimed.quote };
    }
  }

  const data: LabelsData = {
    available: true,
    labels,
    praise,
    complaints,
    concerns,
    advocacy,
    creatorVsCustomer: result.data.creator_vs_customer,
    droppedThemes: dropped,
    pricePosition,
  };
  await ctx.save('labels', data);
  const usable = labels.filter((l) => l.relevant && l.voice !== 'brand' && l.sentiment !== 'neutral').length;
  ctx.note('perception', `${usable} usable opinion${usable === 1 ? '' : 's'} from ${items.length} items read`);
  return 'done';
}

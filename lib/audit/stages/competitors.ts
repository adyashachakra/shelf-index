import 'server-only';
import { mentionsBrand } from '../../evidence/brand-match';
import { brandNotRecognised } from '../../evidence/identity';
import { canonicalUrl, clip, domainOf, isHttpUrl, isLowQualityDomain, isMarketplaceDomain, isSocialDomain, OPEN_WEB_EXCLUDED_DOMAINS } from '../../evidence/normalize';
import { rankCompetitors } from '../../scoring/competitors';
import type { EvidenceLabel } from '../../types';
import type { StageContext } from '../context';
import { resultsToEvidence, sourceLabel } from '../evidence-builders';
import type { CompetitorsData } from '../job';
import { competitorLabelsPrompt } from '../prompts';
import { bestOfQuery, planCompetitors, reviewSearchTerms, RIVALS_SEARCHED, shopperNoun, rivalsToSearch, tierOf } from '../brand-plan';

/**
 * Stage 9: the top three competitors are the brands Gemini recommended most in the same answers,
 * so their visibility costs nothing extra. At the full research depth each also gets one search
 * (1 credit) for a light read of sentiment. Nothing is estimated when that search is skipped or fails.
 */
export async function runCompetitors(ctx: StageContext): Promise<'done' | 'continue'> {
  const { meta, data } = ctx;
  // Format 12: the brand's real competitive set from its profile and the brand-specific answers (no extra request).
  // Without a usable profile, the older rule: the three brands Gemini recommended most.
  const plan = data.competitors ? undefined : planCompetitors({ brand: meta.brand, profile: data.profile ?? null, questions: data.questions ?? [], answers: data.answers ?? [], category: meta.categoryId, categoryNoun: meta.categoryNoun });
  const names = plan ? plan.chosen.map((c) => c.name) : rankCompetitors(data.answers ?? [], meta.brand).map((r) => r.name);
  const state: CompetitorsData = data.competitors ?? {
    names,
    ...(plan ? { plan } : {}),
    searchedNames: [],
    toSearch: rivalsToSearch(names, data.answers ?? []),
    items: [],
    labels: [],
    labeled: false,
  };
  if (!data.competitors) await ctx.save('competitors', state);

  // When the audited brand was not identified in this category, the brands Gemini recommended are not
  // verified competitors of it, so no research is spent on them.
  const notIdentified = brandNotRecognised(data.identity);
  if (meta.tier !== 'full' || state.names.length === 0 || notIdentified) {
    if (!state.labeled) {
      state.labeled = true;
      if (notIdentified) state.note = 'Competitor sentiment was not searched because the audited brand was not recognised in this category.';
      else if (meta.tier !== 'full') state.note = 'Competitor sentiment was skipped to stay inside the monthly research budget.';
      await ctx.save('competitors', state);
    }
    if (meta.tier === 'full' && !notIdentified && (await runListSearch(ctx)) === 'continue') return 'continue';
    ctx.note('competitors', state.names.length === 0 ? 'No competitors named by Gemini' : notIdentified ? `Brands Gemini recommended: ${state.names.join(', ')}` : state.names.join(', '));
    return 'done';
  }

  const seen = new Set(state.items.map((i) => canonicalUrl(i.url)));
  // Sentiment is searched for three rivals only (1 credit each, as before), the ones Gemini named most often; any
  // others show visibility only. A job saved before format 13 keeps its own order.
  const profile = data.profile ?? null;
  const reviewTerms = reviewSearchTerms(meta.categoryId, tierOf(profile?.tier ?? profile?.pricePositioning));
  for (const name of state.toSearch ?? state.names.slice(0, RIVALS_SEARCHED)) {
    const attemptKey = `competitor:${name}`;
    if (state.searchedNames.includes(name) || (meta.attempts[attemptKey] ?? 0) > 0) continue;
    if (ctx.timeLeft() < 14_000) return 'continue';
    meta.attempts[attemptKey] = 1;
    // Format 13: the same words and the same shared list of left-out sites as the audited brand's own review search
    // (stages/audience-search.ts), so the brand and its rivals are compared on the same kind of source. The brand's
    // search also leaves out the brand's own site; a rival's own site is not known here, so it cannot be left out.
    const outcome = await ctx.search(`Competitor sentiment: ${name}`, 'open web, excluding social platforms and document-sharing sites', {
      query: `${name} ${shopperNoun(meta.categoryId, meta.categoryNoun, profile)} ${reviewTerms}`,
      maxResults: 10,
      excludeDomains: [...OPEN_WEB_EXCLUDED_DOMAINS, 'reddit.com', 'youtube.com'],
    });
    if (outcome) {
      const items = resultsToEvidence({
        results: outcome.results,
        kind: 'competitor_source',
        prefix: 'X',
        brand: name,
        startIndex: state.items.length,
        seenUrls: seen,
        competitor: name,
      });
      outcome.entry.kept = items.length;
      state.items.push(...items);
      state.searchedNames.push(name);
    }
    await ctx.save('competitors', state);
  }

  if (!state.labeled) {
    if (state.items.length > 0) {
      if (ctx.timeLeft() < 20_000) return 'continue';
      const result = await ctx.gemini(
        competitorLabelsPrompt(
          meta.categoryLabel,
          state.items.map((i) => ({ id: i.id, source: sourceLabel(i), title: clip(i.title, 120), text: clip(i.text, 700), about: i.competitor ?? '' })),
        ),
        'competitors',
      );
      if (result === null) {
        ctx.warn('Competitor evidence was collected but could not be analysed, so competitor sentiment is not shown.', 'competitors_unanalysed');
      } else {
        const known = new Set(state.items.map((i) => i.id));
        const labels: EvidenceLabel[] = [];
        for (const { same_business: sameBusiness, ...label } of result.data.labels) {
          if (!known.has(label.id) || labels.some((l) => l.id === label.id)) continue;
          // An item that discusses both the competitor and a look-alike is unverified: it is not counted as sentiment.
          labels.push(sameBusiness === 'mixed' ? { ...label, relevant: false, sameBusiness: false, mixedBrand: true } : label);
        }
        state.labels = labels;
      }
    }
    state.labeled = true;
    await ctx.save('competitors', state);
  }

  if ((await runListSearch(ctx)) === 'continue') return 'continue';
  ctx.note('competitors', state.names.join(', '));
  return 'done';
}

/**
 * Format 12: the "best of" list search (1 credit, full depth only). Runs even when no rival was named, because the
 * AI visibility diagnosis reads it whatever the competitor set is.
 */
/**
 * The stored text of a list page. The brand is checked on the full text before clipping: when it is named past the
 * clip, a short excerpt around the first mention is kept so the stored page still shows it.
 */
export function listText(full: string, brand: string): string {
  const head = clip(full, 4000);
  if (!mentionsBrand(full, brand) || mentionsBrand(head, brand)) return head;
  const at = full.toLowerCase().indexOf(brand.toLowerCase());
  if (at < 0) return head;
  return `${clip(full, 3400)} ... ${full.slice(Math.max(0, at - 250), at + 250).trim()}`;
}

async function runListSearch(ctx: StageContext): Promise<'done' | 'continue'> {
  // Format 12: the "best of" list search (1 credit, full depth only). Which pages show up when a shopper looks for the
  // brand's hero product, and does the brand appear in them? Read for the AI visibility diagnosis, as a hypothesis.
  const { meta, data } = ctx;
  if (!data.lists && meta.tier === 'full' && data.profile?.recognized && !brandNotRecognised(data.identity)) {
    if (ctx.timeLeft() < 12_000) return 'continue';
    const query = bestOfQuery(data.profile, meta.categoryNoun, tierOf(data.profile.tier ?? data.profile.pricePositioning), meta.categoryId);
    const outcome = await ctx.search('Third-party "best of" lists for the hero product', 'open web, excluding social platforms and the brand site', {
      query,
      maxResults: 8,
      // The full page text, so the check sees a brand named below the snippet (same credit cost at basic depth).
      rawContent: true,
      excludeDomains: [...OPEN_WEB_EXCLUDED_DOMAINS, 'youtube.com', ...(data.site?.domain ? [data.site.domain] : [])],
    });
    const items = (outcome?.results ?? [])
      // Excluded at the request too; this catches a page returned anyway (a social or low-quality site, the brand's own).
      .filter((r) => {
        const domain = domainOf(r.url);
        return isHttpUrl(r.url) && domain !== '' && !isSocialDomain(domain) && !isLowQualityDomain(domain) && !isMarketplaceDomain(domain) && (!data.site?.domain || domain !== data.site.domain);
      })
      .slice(0, 8)
      .map((r, i) => ({
        id: `L${i + 1}`,
        kind: 'list_source' as const,
        url: r.url,
        domain: domainOf(r.url),
        title: clip(r.title, 200),
        text: listText(r.rawContent ?? r.content, meta.brand),
        sourceUrl: r.url,
      }));
    if (outcome) outcome.entry.kept = items.length;
    await ctx.save('lists', { query, items, searched: outcome !== null });
  }

  return 'done';
}

/** True when a "best of" list page names the brand. The rule lives with the diagnosis (lib/report/diagnosis.ts). */
export { listNamesBrand } from '../../report/diagnosis';

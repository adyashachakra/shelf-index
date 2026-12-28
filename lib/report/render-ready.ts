// The stored report, made ready to show. Like the diagnosis, these readings are worked out from the stored report each
// time it is shown, so reports saved before a rule changed follow the current rule too. Nothing here is written back.
//
// Added after the V1.2 acceptance audit (Aesop, 25 Dec 2026, Adyasha Chakra):
//  - fixes from measured findings: a question customers raise that the brand's site does not answer, and a brand Gemini
//    names only in brand-specific questions. They rest on the brand's own site and Gemini's answers, which this audit
//    measured itself, so they do not need two outside sources;
//  - perception on fewer than 20 counted opinions is a small sample, with low confidence.

import { overallConfidence } from '../scoring/confidence';
import type { FixItem, Metric, Report } from '../types';
import { discoverability } from './visuals';
import { listIsReason } from './diagnosis';
import { notARival } from '../audit/brand-plan';
import { hostOf, namedOnlyInBrandSpecific, publicationsOnly, visibilitySplitOf } from './pages';
import { sourceTally, tallyText } from './sources';

/** Under this many counted opinions, perception is a small sample and its confidence is low. */
export const PERCEPTION_SMALL_SAMPLE = 20;

/** Marks a fix written in code from a measured finding (kept in evidenceBase, never stored). */
export const MEASURED_BASE = 'From what this audit measured on the brand site and in Gemini answers';

/** The tag shown on such a fix. */
export const MEASURED_LABEL = 'Measured in this audit';

export function isMeasuredFix(fix: FixItem): boolean {
  return fix.evidenceBase === MEASURED_BASE;
}

/** True when perception is scored on fewer than 20 counted opinions. */
export function perceptionSmallSample(report: Report): boolean {
  return report.perception.metric.status === 'scored' && report.perception.detail.raw.counted < PERCEPTION_SMALL_SAMPLE;
}

const cache = new WeakMap<Report, Report>();

export function forRender(report: Report): Report {
  const hit = cache.get(report);
  if (hit) return hit;
  let out = report;
  if (perceptionSmallSample(out) && out.perception.metric.status === 'scored' && out.perception.metric.confidence !== 'low') {
    const metric: Metric = {
      ...out.perception.metric,
      confidence: 'low',
      confidenceReason: `${out.perception.metric.confidenceReason.replace(/ Not high: [^.]*\./, '')} Low: a small sample, fewer than ${PERCEPTION_SMALL_SAMPLE} counted opinions.`,
    };
    out = { ...out, perception: { ...out.perception, metric } };
    out = {
      ...out,
      overallConfidence: overallConfidence([
        { name: 'Gemini API recommendation visibility', metric: out.visibility.metric },
        { name: 'audience perception', metric: out.perception.metric },
        { name: 'content gap severity', metric: out.contentGap.metric },
      ]),
    };
  }
  // The report names Gemini, never "AI" in general (Adyasha Chakra, 17 Dec 2026). Stored wording from the evidence
  // review is brought into line ("align customer expectations with AI", Aesop acceptance audit, 25 Dec 2026).
  if (out.disconnect.disagreements.some((d) => /\bAI\b/.test(`${d.title} ${d.implication}`))) {
    const g = (t: string) => t.replace(/\bAI\b/g, 'Gemini');
    out = { ...out, disconnect: { ...out.disconnect, disagreements: out.disconnect.disagreements.map((d) => ({ ...d, title: g(d.title), implication: g(d.implication) })) } };
  }
  // The "best of" list is a possible reason only when the brand is missing from most list pages. Reports saved before
  // the rule (Our Place audit, 26 Dec 2026) gave it whenever one page left the brand out; on most pages it is now
  // shown as a strength instead (listCheckLine).
  const diag = out.visibilityDiagnosis;
  if (diag?.listCheck && !listIsReason(diag.listCheck) && diag.reasons.some((r) => r.id === 'best_of_lists')) {
    out = { ...out, visibilityDiagnosis: { ...diag, reasons: diag.reasons.filter((r) => r.id !== 'best_of_lists') } };
  }
  // A shop, a name too short to identify, or (in a broad category) a brand not shown to sell the brand's product type is
  // not a rival (Brightland audit, 28 Dec 2026). Reports saved before the rule are shown with those rows moved to the
  // brands not compared, with the reason. The profile's own rivals are kept: the profile says what they sell.
  if (out.competitors.kind === 'competitors') {
    const profileRivals = new Set((out.brandProfile?.directRivals ?? []).map((r) => r.name.toLowerCase()));
    const dropped: { name: string; reason: string }[] = [];
    const rows = out.competitors.rows.filter((row) => {
      if (row.isAuditedBrand) return true;
      // The profile's own rivals skip only the product-type check: the profile says what they sell.
      const reason = notARival(row.name, out.answers, out.brandProfile ?? null, out.category.id, out.category.label, !profileRivals.has(row.name.toLowerCase()));
      if (reason) dropped.push({ name: row.name, reason });
      return !reason;
    });
    if (dropped.length > 0) {
      const kept = (out.competitors.notChosen ?? []).filter((n) => !dropped.some((d) => d.name.toLowerCase() === n.name.toLowerCase()));
      // A rival left unsearched because its search went to a brand now set aside says so, not "the 3 named most often".
      const searchedAway = out.competitors.rows.filter((r) => !r.isAuditedBrand && dropped.some((d) => d.name === r.name) && r.sentiment.status !== 'not_measured').map((r) => r.name);
      const why = searchedAway.length
        ? `Not searched in this audit: its ${searchedAway.length === 1 ? 'sentiment search' : `${searchedAway.length} sentiment searches`} went to ${searchedAway.join(', ')}, which ${searchedAway.length === 1 ? 'is' : 'are'} no longer counted as ${searchedAway.length === 1 ? 'a rival' : 'rivals'}. A new audit searches this rival. Visibility is measured for every rival.`
        : null;
      const fixed = why ? rows.map((r) => (!r.isAuditedBrand && r.sentiment.status === 'not_measured' && /^Not searched: sentiment is searched for/.test(r.sentiment.reason) ? { ...r, sentiment: { ...r.sentiment, reason: why } } : r)) : rows;
      out = { ...out, competitors: { ...out.competitors, rows: fixed, notChosen: [...dropped, ...kept] } };
    }
  }
  // Every counted opinion from a publication: the stored disconnect headline says "publications", not "people"
  // (Brightland audit, 28 Dec 2026).
  if (publicationsOnly(out) && /\bpeople\b/i.test(out.disconnect.headline ?? '')) {
    const h = (out.disconnect.headline ?? '').replace(/^People rate/, 'Publications rate').replace(/the people who discuss it/g, 'the publications that cover it');
    out = { ...out, disconnect: { ...out.disconnect, headline: h } };
  }
  const extra = measuredFixes(out);
  if (extra.length > 0) {
    const stored = out.fixes.filter((f) => !isMeasuredFix(f));
    const note =
      stored.length === 0
        ? `No recommendation from the evidence review met the two-source rule. The ${extra.length === 1 ? 'fix' : `${extra.length} fixes`} shown ${extra.length === 1 ? 'is' : 'are'} written from what this audit measured on the brand's own site and in Gemini's answers, which ${extra.length === 1 ? 'needs' : 'need'} no outside sources.`
        : `${out.fixesNote ? `${out.fixesNote} ` : ''}${extra.length === 1 ? 'One fix is' : `${extra.length} fixes are`} written from what this audit measured on the brand's own site and in Gemini's answers, which need no outside sources.`;
    out = { ...out, fixes: [...stored, ...extra], fixesNote: note };
  }
  cache.set(report, out);
  return out;
}

/** The measured findings, as fixes. Only for format 12 reports, where both findings are recorded. */
export function measuredFixes(report: Report): FixItem[] {
  if (report.version < 12 || report.fixes.some(isMeasuredFix)) return [];
  const out: FixItem[] = [];
  const stored = report.fixes;
  const storedIds = new Set(stored.flatMap((f) => f.evidenceIds));
  const pagesRead = report.contentGap.detail.pagesRead ?? 0;

  // Questions customers raise that the site does not answer (not found first, then only touched on).
  const rows = discoverability(report).rows.filter((r) => r.item.source === 'customer_concern' && (r.state === 'missing' || r.state === 'partial'));
  rows.sort((a, b) => (a.state === 'missing' ? 0 : 1) - (b.state === 'missing' ? 0 : 1));
  for (const { item, state } of rows) {
    const concern = report.perception.concerns.find((c) => c.id === item.id) ?? report.perception.concerns.find((c) => c.label.toLowerCase() === item.text.toLowerCase());
    const people = concern?.evidenceIds ?? [];
    const tally = sourceTally(people, report.evidence);
    if (tally.excerpts === 0) continue; // a customer question must point to what customers said
    if (people.some((id) => storedIds.has(id)) && stored.some((f) => f.finding === 'Content gap')) continue;
    const page = item.url ? report.evidence.find((e) => e.kind === 'site_page' && e.url === item.url) : undefined;
    const onSite = state === 'missing' ? `was not found on the ${pagesRead > 0 ? `${pagesRead} ` : ''}site pages read` : 'is only touched on by the site';
    out.push({
      action: `Answer on the brand site: "${item.text.replace(/\s+$/, '')}"`,
      why: `Customers raise this question (${tallyText(tally)}), and it ${onSite}.`,
      priority: 90 + out.length,
      effort: 'Low',
      expectedImpact: "Shoppers who ask this could find the brand's own answer. This audit does not measure whether that changes what people say or what Gemini recommends.",
      evidenceIds: [...people, ...(page ? [page.id] : [])],
      evidenceBase: MEASURED_BASE,
      finding: 'Content gap',
      where: state === 'partial' && item.url ? `The page that touches on it (${hostOf(item.url)}), or the brand's FAQ` : "A product page or the brand's FAQ",
      metric: 'Whether the brand site answers the question',
      nextAuditCheck: 'Check the same question against the brand site and compare with this audit.',
    });
    if (out.length >= 2) break;
  }

  // Named only in the brand-specific questions, none of the generic ones.
  const split = visibilitySplitOf(report);
  if (split && namedOnlyInBrandSpecific(report) && !stored.some((f) => f.finding === 'AI visibility')) {
    const generic = report.visibility.detail.rows.filter((r) => r.state === 'counted' && report.answers.find((a) => a.id === r.answerId)?.kind === 'generic');
    const rivals = [...new Set(generic.map((r) => r.topBrands[0]).filter((b): b is string => !!b))].slice(0, 3);
    out.push({
      action: 'Cover the broad category questions on the brand site, not only its niche',
      why: `Gemini named ${report.brand} in ${split.specific.named} of ${split.specific.counted} brand-specific questions and ${split.generic.named} of ${split.generic.counted} generic ones${rivals.length ? `, where it named ${rivals.join(', ')} first` : ''}.`,
      priority: 95,
      effort: 'Medium',
      expectedImpact: 'Pages that answer the broad questions shoppers ask may give Gemini a reason to name the brand there too. This audit cannot show that they will.',
      evidenceIds: generic.map((r) => r.answerId),
      evidenceBase: MEASURED_BASE,
      finding: 'AI visibility',
      where: "Category and guide pages on the brand site that answer this audit's generic questions",
      metric: 'Whether Gemini names the brand in the generic questions',
      nextAuditCheck: `Ask the same generic questions and compare with this audit's ${split.generic.named} of ${split.generic.counted}.`,
    });
  }
  return out;
}
